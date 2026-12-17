"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { STAFF_ROLES, type Role } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  TERMS_VERSION,
  changePasswordSchema,
  emailOnlySchema,
  fieldErrorsFrom,
  newPasswordSchema,
  otpSchema,
  passwordSignInSchema,
  registerSchema,
  safeNext,
  totpSchema,
  type FormState,
} from "@/features/auth/schemas";
import { CODE_FAILED, SIGN_IN_FAILED, passwordErrorMessage, rateOrGeneric } from "@/features/auth/messages";

import { appUrl } from "@/lib/app-url";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Short-lived cookie so the "check your email" page knows where we sent the link. Never put emails in URLs. */
const PENDING_EMAIL_COOKIE = "ceda_pending_email";

function callbackUrl(next: string) {
  return `${appUrl()}/auth/callback?next=${encodeURIComponent(next)}`;
}

/** Audit trail entry. A failure here must never block the person, so errors are ignored. */
async function audit(supabase: Supabase, action: string, detail: Record<string, string> = {}) {
  await supabase.rpc("log_event", { p_action: action, p_detail: detail });
}

/** Shared judging accounts can't change their password or add a code: it would lock the other judges out. */
const DEMO_LOCKED = "This is a shared demo account, so its password and two-step sign-in can't be changed. Register your own account to try this.";
async function isDemoAccount(supabase: Supabase): Promise<boolean> {
  const { data } = await supabase.rpc("is_demo_account");
  return data === true;
}

/**
 * Where to send someone right after they sign in. Staff (and anyone who has turned on an
 * authenticator app) go through /auth/mfa first. Mirrors getSession() in src/lib/auth.ts.
 */
async function afterSignInPath(supabase: Supabase, next: string): Promise<string> {
  const [{ data: roles }, { data: aal }, { data: mfaOk }, { data: exempt }] = await Promise.all([
    supabase.rpc("my_roles"),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    // Same rule as RLS: aal2, staff MFA switched off, or a judging demo account.
    supabase.rpc("mfa_ok"),
    supabase.rpc("is_demo_account"),
  ]);
  if (exempt === true) return next; // shared demo account: never ask for a code
  const isStaff = ((roles ?? []) as Role[]).some((r) => STAFF_ROLES.includes(r));
  const atAal2 = aal?.currentLevel === "aal2";
  const hasFactor = aal?.nextLevel === "aal2";
  if (!atAal2 && ((isStaff && mfaOk !== true) || hasFactor)) {
    return `/auth/mfa?next=${encodeURIComponent(next)}`;
  }
  return next;
}

// ---------------------------------------------------------------------------
// Register and verify
// ---------------------------------------------------------------------------

export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    district: String(formData.get("district") ?? ""),
    omang: String(formData.get("omang") ?? ""),
    password: String(formData.get("password") ?? ""),
    consent: formData.get("consent") ?? "",
    newChallenges: formData.get("newChallenges") ?? undefined,
  };
  const values = { fullName: raw.fullName, email: raw.email, phone: raw.phone, consent: String(raw.consent), newChallenges: String(raw.newChallenges ?? ""), district: raw.district, omang: raw.omang };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const { fullName, email, phone, district, omang, password, newChallenges } = parsed.data;
  const next = safeNext(String(formData.get("next") ?? ""));
  const supabase = await createClient();
  // After the link in the email, new accounts get the (optional for citizens) authenticator step.
  const { data: signUp, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl(`/auth/mfa?next=${encodeURIComponent(next)}&welcome=1`),
      // email_new_challenges is read by ceda.handle_new_user (migration 26) to set the alert.
      data: {
        full_name: fullName, phone, terms_version: TERMS_VERSION,
        email_new_challenges: newChallenges === "on",
        district, // read by handle_new_user (migration 27)
      },
    },
  });
  if (error) {
    if (error.code === "weak_password" || error.message.toLowerCase().includes("password")) {
      return { fieldErrors: { password: passwordErrorMessage(error) }, values };
    }
    // Supabase does not reveal existing accounts here (it answers as if the sign-up worked),
    // so anything else is a real failure such as rate limiting.
    return { message: rateOrGeneric(error), values };
  }

  // Omang goes straight to its own table, never into sign-up metadata (that is copied into every session token).
  // If the email already had an account, Supabase returns a made-up user id, so this insert fails harmlessly.
  if (signUp.user) {
    const { error: omangErr } = await createAdminClient().from("omang_numbers").insert({ user_id: signUp.user.id, omang });
    if (omangErr && omangErr.code !== "23503") console.error("omang insert", omangErr.message); // 23503 = no such user
  }

  const jar = await cookies();
  jar.set(PENDING_EMAIL_COOKIE, email, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 30, path: "/auth" });
  redirect("/auth/verify");
}

export async function resendVerification(_prev: FormState, formData: FormData): Promise<FormState> {
  const jar = await cookies();
  const parsed = emailOnlySchema.safeParse({ email: String(formData.get("email") ?? jar.get(PENDING_EMAIL_COOKIE)?.value ?? "") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: callbackUrl("/auth/mfa?next=/portal&welcome=1") },
  });
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { message: rateOrGeneric(error) };
  jar.set(PENDING_EMAIL_COOKIE, parsed.data.email, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 30, path: "/auth" });
  // Same answer whether or not the account exists.
  return { ok: true, message: "If that address is waiting for confirmation, we've sent a new link. Check your inbox and spam folder." };
}

// ---------------------------------------------------------------------------
// Sign in: password or a one-time email code
// ---------------------------------------------------------------------------

export async function signInWithPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const next = safeNext(String(formData.get("next") ?? ""));
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = passwordSignInSchema.safeParse({ email: values.email, password: String(formData.get("password") ?? "") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const rate = error.status === 429 || error.code?.startsWith("over_");
    return { message: rate ? rateOrGeneric(error) : SIGN_IN_FAILED, values };
  }
  await audit(supabase, "auth.sign_in", { method: "password" });
  redirect(await afterSignInPath(supabase, next));
}

export async function sendSignInCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = emailOnlySchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const supabase = await createClient();
  // shouldCreateUser:false means this never creates accounts. Supabase errors for unknown
  // emails, but we answer the same way so nobody can test which emails are registered.
  const { error } = await supabase.auth.signInWithOtp({ email: parsed.data.email, options: { shouldCreateUser: false } });
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { message: rateOrGeneric(error), values };
  return { ok: true, values: { email: parsed.data.email } };
}

export async function verifySignInCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const next = safeNext(String(formData.get("next") ?? ""));
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = otpSchema.safeParse({ email: values.email, code: String(formData.get("code") ?? "") });
  if (!parsed.success) return { ok: true, fieldErrors: fieldErrorsFrom(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: "email" });
  if (error) {
    const rate = error.status === 429 || error.code?.startsWith("over_");
    return { ok: true, fieldErrors: { code: rate ? rateOrGeneric(error) : CODE_FAILED }, values };
  }
  await audit(supabase, "auth.sign_in", { method: "email_code" });
  redirect(await afterSignInPath(supabase, next));
}

// ---------------------------------------------------------------------------
// MFA (TOTP authenticator app)
// ---------------------------------------------------------------------------

export type EnrolmentState = { factorId?: string; qrCode?: string; secret?: string; message?: string };

/** Starts a fresh authenticator enrolment and returns the QR code and manual-entry secret. */
export async function startTotpEnrolment(): Promise<EnrolmentState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { message: "Your session has ended. Sign in again to continue." };
  if (await isDemoAccount(supabase)) return { message: DEMO_LOCKED };

  // Clear half-finished enrolments (someone reloaded the page) so they don't pile up.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.factor_type === "totp" && f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const added = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Gaborone", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "CEDA Innovate", friendlyName: `Authenticator app, added ${added}` });
  if (error?.code === "mfa_totp_enroll_not_enabled") {
    return { message: "Authenticator apps are switched off on this server. An administrator needs to turn on TOTP in the Supabase Auth settings." };
  }
  if (error || !data) return { message: error ? rateOrGeneric(error) : "We couldn't start the set-up. Try again." };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Verifies a 6-digit authenticator code (both first enrolment and later sign-ins). */
export async function verifyTotp(_prev: FormState, formData: FormData): Promise<FormState> {
  const next = safeNext(String(formData.get("next") ?? ""), "/staff");
  const enrolling = formData.get("enrolling") === "1";
  const parsed = totpSchema.safeParse({ factorId: String(formData.get("factorId") ?? ""), code: String(formData.get("code") ?? "") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: parsed.data.factorId, code: parsed.data.code });
  if (error) {
    const rate = error.status === 429 || error.code?.startsWith("over_");
    return { fieldErrors: { code: rate ? rateOrGeneric(error) : "That code didn't match. Codes change every 30 seconds, so use the one showing now. Check your phone's clock is set automatically." } };
  }
  await audit(supabase, enrolling ? "auth.mfa_enrolled" : "auth.mfa_verified", { factor: "totp" });
  redirect(next);
}

/** Removes an authenticator. Supabase only allows this from an MFA-verified (aal2) session. */
export async function removeFactor(_prev: FormState, formData: FormData): Promise<FormState> {
  const factorId = String(formData.get("factorId") ?? "");
  if (!factorId) return { message: "Choose an authenticator to remove." };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) {
    if (error.code === "insufficient_aal" || error.status === 401 || error.status === 403) {
      return { message: "For your safety, confirm a code from your authenticator app before removing it." };
    }
    return { message: rateOrGeneric(error) };
  }
  // Refresh the session so it no longer claims a factor that is gone.
  await supabase.auth.refreshSession();
  await audit(supabase, "auth.mfa_removed", { factor: "totp" });
  return { ok: true, message: "Authenticator removed." };
}

// ---------------------------------------------------------------------------
// Passwords
// ---------------------------------------------------------------------------

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = emailOnlySchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: callbackUrl("/auth/reset") });
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { message: rateOrGeneric(error), values };
  return { ok: true, values: { email: parsed.data.email } };
}

/** Sets a new password from the reset link (the callback has already signed the person in). */
export async function setNewPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({ password: String(formData.get("password") ?? ""), confirm: String(formData.get("confirm") ?? "") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "Your reset link has expired. Ask for a new one." };
  if (await isDemoAccount(supabase)) return { message: DEMO_LOCKED };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error?.code === "insufficient_aal") {
    return { message: "Your account uses an authenticator app. Confirm a code from it first, then choose your new password.", values: { needMfa: "1" } };
  }
  if (error) return { fieldErrors: { password: passwordErrorMessage(error) } };
  await audit(supabase, "auth.password_reset");
  // Anyone who had the old password is signed out everywhere else.
  await supabase.auth.signOut({ scope: "others" });
  return { ok: true };
}

/** Change password from the account page. Supabase checks the current password (require_current_password). */
export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = changePasswordSchema.safeParse({
    current: String(formData.get("current") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { message: "Your session has ended. Sign in again to continue." };
  if (await isDemoAccount(supabase)) return { message: DEMO_LOCKED };

  const nonce = String(formData.get("nonce") ?? "").trim();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    current_password: parsed.data.current,
    ...(nonce ? { nonce } : {}),
  });
  if (error) {
    if (error.code === "reauthentication_needed" || error.code === "reauth_nonce_missing") {
      // Supabase wants a fresh proof of identity: it emails a 6-digit code to enter below.
      await supabase.auth.reauthenticate();
      return { message: "For your safety we've emailed you a 6-digit code. Enter it below with your passwords again.", values: { needNonce: "1" } };
    }
    if (error.code === "insufficient_aal") {
      return { message: "Your account uses an authenticator app. Confirm a code from it first, then change your password.", values: { needMfa: "1" } };
    }
    if (error.code === "reauthentication_not_valid") {
      return { fieldErrors: { nonce: CODE_FAILED }, values: { needNonce: "1" } };
    }
    const msg = passwordErrorMessage(error);
    const field = msg.startsWith("Your current password") ? "current" : "password";
    return { fieldErrors: { [field]: msg } };
  }
  await audit(supabase, "auth.password_changed");
  return { ok: true, message: "Password changed. Use your new password next time you sign in." };
}

export async function signOutOtherSessions(): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) return { message: rateOrGeneric(error) };
  await audit(supabase, "auth.signed_out_others");
  return { ok: true, message: "Done. You're now signed out on every other device and browser." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

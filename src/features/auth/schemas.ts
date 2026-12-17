import { z } from "zod";
import { DISTRICTS } from "@/lib/districts";

/** Must match minimum_password_length in supabase/config.toml. */
export const PASSWORD_MIN = 10;

/** The version of the terms and privacy notice a person agrees to at registration. */
export const TERMS_VERSION = "2026-11-22"; // privacy notice version (migration 31)

/** Rules shown next to every new-password field. Supabase enforces the length; the rest is advice. */
export const PASSWORD_RULES = [
  { id: "length", label: `At least ${PASSWORD_MIN} characters`, test: (p: string) => p.length >= PASSWORD_MIN },
  { id: "mixed", label: "Letters and at least one number", test: (p: string) => /[a-z]/i.test(p) && /\d/.test(p) },
  { id: "phrase", label: "Not your name or email (a short phrase works well)", test: () => true, advice: true },
] as const;

const email = z.string().trim().toLowerCase().email("Enter an email address like name@example.com.");
const newPassword = z.string().min(PASSWORD_MIN, `Your password needs at least ${PASSWORD_MIN} characters.`).max(72, "Use 72 characters or fewer.");
const code = z.string().trim().regex(/^\d{6}$/, "Enter the six digits.");

export const MOBILE_ERROR = "Enter your Botswana mobile number, like 71 234 567 or +267 71 234 567.";
export const DISTRICT_ERROR = "Choose the district you live in.";
export const OMANG_ERROR = "Enter your Omang number: the 9 digits printed on your card.";

/** 9 digits, spaces allowed while typing. */
export const toOmang = (raw: string): string | null => {
  const d = raw.replace(/\s/g, "");
  return /^\d{9}$/.test(d) ? d : null;
};

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120, "Use 120 characters or fewer."),
  email,
  // Required. Not used for sign-in yet (SMS codes are phase 2). Saved as +267 and 8 digits.
  phone: z
    .string()
    .refine((v) => toBotswanaMobile(v) !== null, MOBILE_ERROR)
    .transform((v) => toBotswanaMobile(v)!),
  district: z.enum(DISTRICTS, { error: DISTRICT_ERROR }),
  omang: z.string().refine((v) => toOmang(v) !== null, OMANG_ERROR).transform((v) => toOmang(v)!),
  password: newPassword,
  consent: z.literal("on", { error: "Tick the box to agree to the terms of use and privacy notice." }),
  newChallenges: z.literal("on").optional(),
});

/** A Botswana mobile number (8 digits starting with 7, optional +267 / 00267 / 267) as "+2677xxxxxxx", else null. */
export function toBotswanaMobile(raw: string): string | null {
  const m = raw.replace(/[\s().-]/g, "").match(/^(?:\+267|00267|267)?(7\d{7})$/);
  return m ? `+267${m[1]}` : null;
}

export const passwordSignInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export const emailOnlySchema = z.object({ email });

export const otpSchema = z.object({ email, code });

export const totpSchema = z.object({ factorId: z.string().min(1), code });

export const newPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The two passwords don't match." });

export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password."), password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The two passwords don't match." })
  .refine((v) => v.password !== v.current, { path: ["password"], message: "Choose a password you haven't used here before." });

/** What every auth server action returns to its form. */
export type FormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Echo back typed values (never passwords) so the form keeps them after an error. */
  values?: Record<string, string>;
};

/** Turns zod issues into { field: "first message" }. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/**
 * Only allow redirects to our own pages. Blocks "https://evil.example", "//evil.example"
 * and "/\evil.example", which browsers treat as other sites.
 */
/** Signed-out visitors start at Register (most are new) and land back on `target` once confirmed. */
export function viaRegister(target: string, signedIn: boolean): string {
  return signedIn ? target : `/auth/register?next=${encodeURIComponent(target)}`;
}

export function safeNext(next: string | null | undefined, fallback = "/portal"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  // Browsers strip tabs and newlines and treat "\\" like "/", so "/\t/evil.com" would leave the site.
  if (/[\x00-\x1f\x7f\\]/.test(next)) return fallback;
  try {
    const u = new URL(next, "http://x");
    if (u.origin !== "http://x") return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}

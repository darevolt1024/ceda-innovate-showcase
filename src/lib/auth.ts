import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "innovator" | "evaluator" | "committee" | "admin" | "chat_agent" | "branch_officer" | "process_owner";
export const STAFF_ROLES: Role[] = ["evaluator", "committee", "admin", "chat_agent", "branch_officer", "process_owner"];

export type Session = {
  userId: string;
  email: string | null;
  isAnonymous: boolean;
  profile: { full_name: string; is_staff: boolean; department_id: string | null; branch_id: string | null; locale: string } | null;
  roles: Role[];
  aal: "aal1" | "aal2";
  hasStaffRole: boolean;
  /** Staff roles need an MFA session; when this is true, staff pages send the user to /auth/mfa. */
  needsMfa: boolean;
  /** A judging demo account that may skip MFA (ceda.demo_accounts). Shown as a banner. */
  isDemoAccount: boolean;
};

/** The current user, their roles and MFA level. Cached per request. */
/** A real account is signed in (anonymous chat visitors don't count). */
export async function isSignedIn(): Promise<boolean> {
  const s = await getSession();
  return !!s && !s.isAnonymous;
}

export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: roles }, { data: aalData }, { data: mfaOk }, { data: exempt }] = await Promise.all([
    supabase.from("profiles").select("full_name,is_staff,department_id,branch_id,locale").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_roles"),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    // The database decides (same rule as RLS): aal2, MFA switched off, or a demo account.
    supabase.rpc("mfa_ok"),
    supabase.rpc("is_demo_account"),
  ]);
  const roleList = ((roles as string[] | null) ?? []) as Role[];
  const hasStaffRole = roleList.some((r) => STAFF_ROLES.includes(r));
  const aal = (aalData?.currentLevel ?? "aal1") as "aal1" | "aal2";
  return {
    userId: user.id,
    email: user.email ?? null,
    isAnonymous: !!user.is_anonymous,
    profile: profile ?? null,
    roles: roleList,
    aal,
    hasStaffRole,
    needsMfa: hasStaffRole && mfaOk !== true,
    isDemoAccount: exempt === true,
  };
});

/** For innovator pages. Sends signed-out (or anonymous chat) users to sign in. */
export async function requireUser(next: string): Promise<Session> {
  const s = await getSession();
  if (!s || s.isAnonymous) redirect(`/auth/sign-in?next=${encodeURIComponent(next)}`);
  return s;
}

/** For staff pages. Requires one of the roles and an MFA session. */
export async function requireRole(roles: Role[], next: string): Promise<Session> {
  const s = await requireUser(next);
  if (s.needsMfa) redirect(`/auth/mfa?next=${encodeURIComponent(next)}`);
  if (!roles.some((r) => s.roles.includes(r))) redirect("/forbidden");
  return s;
}

export const hasRole = (s: Session | null, ...roles: Role[]) => !!s && roles.some((r) => s.roles.includes(r));

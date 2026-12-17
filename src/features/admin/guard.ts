import "server-only";
import { getSession, type Session } from "@/lib/auth";

/**
 * Server actions can be called directly, so each one checks the role again.
 * The database checks too (RLS needs an admin with MFA); this just gives a clear message first.
 */
export async function adminOrNull(): Promise<Session | null> {
  const s = await getSession();
  if (!s || s.isAnonymous || s.needsMfa || !s.roles.includes("admin")) return null;
  return s;
}

export const NOT_ADMIN = { ok: false, message: "Only an Innovation Unit admin with an MFA-verified session can do this. Sign in again and retry." };

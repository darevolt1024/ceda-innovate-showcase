import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/features/auth/auth-shell";
import { MfaChallenge, MfaEnrol } from "@/features/auth/mfa-forms";
import { safeNext } from "@/features/auth/schemas";
import { SignOutButton } from "@/components/layout/sign-out-button";

export const metadata: Metadata = { title: "Authenticator app" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string; welcome?: string }> }) {
  const { next: rawNext, welcome } = await searchParams;
  // A signed-out visitor goes to sign in, then comes back here (as a relative path).
  const here = rawNext ? `/auth/mfa?next=${encodeURIComponent(rawNext)}` : "/auth/mfa";
  const session = await requireUser(here);
  const next = safeNext(rawNext, session.hasStaffRole ? "/staff" : "/portal");

  // Already verified in this session, or a shared judging demo account: nothing to do.
  if (session.aal === "aal2" || session.isDemoAccount) redirect(next);

  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = factors?.totp.find((f) => f.status === "verified");
  // Staff must use MFA; for everyone else it is strongly recommended but optional.
  const optional = !session.needsMfa;
  const isWelcome = welcome === "1";

  if (verified) {
    return (
      <AuthShell
        title="One more step"
        intro="Enter the code from your authenticator app to confirm it's you."
        footer={
          <div className="grid justify-center gap-2">
            <p>Lost your phone? Use Help to contact CEDA. We’ll confirm who you are and reset it.</p>
            <div className="flex justify-center"><SignOutButton /></div>
          </div>
        }
      >
        <MfaChallenge factorId={verified.id} next={next} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={isWelcome ? "Your email is confirmed. Now protect your account" : "Set up your authenticator app"}
      step={isWelcome ? 3 : undefined}
      intro={
        optional
          ? "Add a second step when you sign in, so nobody else can open your ideas even if they learn your password. It takes about a minute."
          : "Your staff role can see other people's ideas and scores, so CEDA requires a second step when you sign in. It takes about a minute."
      }
      footer={
        optional ? (
          <Link href={next} className="btn btn-ghost">
            Skip for now
          </Link>
        ) : (
          <div className="flex justify-center"><SignOutButton /></div>
        )
      }
    >
      {optional && isWelcome && (
        <p className="notice notice-pos mb-5" role="status">
          Welcome to CEDA Innovate. You’re signed in.
        </p>
      )}
      <MfaEnrol next={next} />
    </AuthShell>
  );
}

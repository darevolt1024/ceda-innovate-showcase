import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ClaimForm } from "@/features/wizard/claim-form";

export const metadata: Metadata = { title: "Claim your idea" };

/**
 * A citizen opens this from the invite email after a branch officer submitted an idea for them.
 * Signed-out visitors are sent to sign in (or register) and come back here through ?next=.
 * Claiming happens on a button press, not on page load, so a link preview can't use up the invite.
 */
export default async function ClaimPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const session = await requireUser(`/portal/claim?token=${encodeURIComponent(token)}`);

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="text-2xl md:text-3xl">Claim your idea</h1>
      {token ? (
        <>
          <p className="mt-3">
            A CEDA branch officer submitted an idea for you. Add it to your account to follow its progress, answer CEDA&apos;s
            questions and keep your receipt.
          </p>
          <p className="mt-2 text-muted">
            You are signed in as <b>{session.email}</b>. This must be the email address you gave at the branch.
          </p>
          <ClaimForm token={token} />
        </>
      ) : (
        <div className="mt-4 grid gap-4">
          <p className="notice">This link is missing its invite code. Open the full link from the email CEDA sent you.</p>
          <p><Link href="/portal" className="btn btn-secondary">Go to my ideas</Link></p>
        </div>
      )}
    </div>
  );
}

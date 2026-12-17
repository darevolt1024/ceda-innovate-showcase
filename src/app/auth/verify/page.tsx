import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { AuthShell } from "@/features/auth/auth-shell";
import { ResendForm } from "@/features/auth/resend-form";

export const metadata: Metadata = { title: "Check your email" };

/** Step 2 of registration. The address comes from a short-lived cookie set by register(), never the URL. */
export default async function VerifyPage() {
  const email = (await cookies()).get("ceda_pending_email")?.value;

  return (
    <AuthShell
      title="Check your email"
      step={2}
      intro={
        email ? (
          <>
            We’ve sent a confirmation link to <strong className="text-text">{email}</strong>. Open it on this device to finish
            setting up your account.
          </>
        ) : (
          "We've sent you a confirmation link. Open it on this device to finish setting up your account."
        )
      }
      footer={
        <>
          Wrong address?{" "}
          <Link href="/auth/register" className="font-semibold text-text underline">
            Start again
          </Link>
        </>
      }
    >
      <div className="grid gap-5">
        <ul className="grid list-disc gap-1.5 pl-5 text-[0.95rem]">
          <li>The link works once and expires after 10 minutes.</li>
          <li>Can’t see it? Check your spam or promotions folder.</li>
          <li>Already confirmed? <Link href="/auth/sign-in" className="underline">Sign in</Link>.</li>
        </ul>
        <ResendForm knownEmail={!!email} />
      </div>
    </AuthShell>
  );
}

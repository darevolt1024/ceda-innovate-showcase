import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { AuthShell } from "@/features/auth/auth-shell";
import { ResetForm } from "@/features/auth/password-forms";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached from the reset email via /auth/callback, which signs the person in first. */
export default async function ResetPage() {
  const session = await getSession();

  if (!session || session.isAnonymous) {
    return (
      <AuthShell title="This reset link has expired" intro="Reset links work once and only for 10 minutes. Ask for a new one and open it on this device.">
        <Link href="/auth/forgot" className="btn btn-primary w-full">
          Send me a new link
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" intro={session.email ? <>For {session.email}.</> : undefined}>
      <ResetForm />
    </AuthShell>
  );
}

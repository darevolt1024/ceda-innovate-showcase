import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/features/auth/auth-shell";
import { ForgotForm } from "@/features/auth/password-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPage() {
  return (
    <AuthShell
      title="Reset your password"
      intro="Tell us the email on your account and we'll send you a link to choose a new password."
      footer={
        <Link href="/auth/sign-in" className="font-semibold text-text underline">
          Back to sign in
        </Link>
      }
    >
      <ForgotForm />
    </AuthShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AuthShell } from "@/features/auth/auth-shell";
import { SignInForm } from "@/features/auth/sign-in-form";
import { safeNext } from "@/features/auth/schemas";

export const metadata: Metadata = { title: "Sign in" };

const LINK_NOTICES: Record<string, string> = {
  expired:
    "That link has expired or was already used. If you were confirming your email, it may already be confirmed: try signing in. Otherwise ask for a new link.",
  "reset-expired": "That reset link has expired or was already used. Ask for a new one below.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; link?: string }> }) {
  const { next: rawNext, link } = await searchParams;
  const next = safeNext(rawNext);

  // Already signed in: carry on (staff still go through MFA if they need it).
  const session = await getSession();
  if (session && !session.isAnonymous) {
    redirect(session.needsMfa ? `/auth/mfa?next=${encodeURIComponent(next)}` : next);
  }

  const notice = link ? LINK_NOTICES[link] : undefined;

  return (
    <AuthShell
      title="Sign in"
      intro="Track your ideas, answer evaluators and see your receipts."
      footer={
        <>
          New here?{" "}
          <Link href={rawNext ? `/auth/register?next=${encodeURIComponent(next)}` : "/auth/register"} className="font-semibold text-text underline">
            Create an account
          </Link>
        </>
      }
    >
      {notice && (
        <p className="notice mb-5" role="status">
          {notice}
          {link === "reset-expired" && (
            <>
              {" "}
              <Link href="/auth/forgot" className="underline">
                Reset your password
              </Link>
            </>
          )}
        </p>
      )}
      <SignInForm next={next} />
    </AuthShell>
  );
}

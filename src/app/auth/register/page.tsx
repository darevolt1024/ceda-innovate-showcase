import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AuthShell } from "@/features/auth/auth-shell";
import { RegisterForm } from "@/features/auth/register-form";
import { safeNext } from "@/features/auth/schemas";

export const metadata: Metadata = { title: "Create your account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  const session = await getSession();
  if (session && !session.isAnonymous) redirect(next);

  return (
    <AuthShell
      title="Create your account"
      intro="Three short steps, then you can submit your first idea and follow it all the way through."
      step={1}
      footer={
        <>
          Already have an account?{" "}
          <Link href={rawNext ? `/auth/sign-in?next=${encodeURIComponent(next)}` : "/auth/sign-in"} className="font-semibold text-text underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm next={next} />
    </AuthShell>
  );
}

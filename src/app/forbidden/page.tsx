import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "You don't have access to this page" };

/** Where requireRole() sends people whose role doesn't cover a page. */
export default function ForbiddenPage() {
  return (
    <div className="px-4 py-16 md:py-24">
      <div className="mx-auto max-w-[520px]">
        <h1 className="text-[1.9rem]">You don’t have access to this page</h1>
        <p className="mt-3 text-[1.05rem]">
          Your account is signed in, but your role doesn’t include this part of CEDA Innovate. Each page only opens for the people
          who need it, for example evaluators only see the ideas assigned to them.
        </p>
        <p className="mt-3 text-muted">If you think you should have access, ask a CEDA Innovate administrator to check your role.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/portal" className="btn btn-primary">
            Go to my ideas
          </Link>
          <Link href="/" className="btn btn-secondary">
            CEDA Innovate home
          </Link>
        </div>
      </div>
    </div>
  );
}

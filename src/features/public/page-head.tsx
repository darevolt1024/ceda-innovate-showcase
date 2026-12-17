import { createClient } from "@/lib/supabase/server";
import { isSampleData } from "@/features/admin/reports";
import Link from "next/link";
import type { ReactNode } from "react";

/** The heading block at the top of every public page. */
export function PageHead({ title, intro, back, children }: {
  title: string;
  intro?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-border bg-surface">
      <div className="container-page py-10 md:py-14">
        {back && (
          <Link href={back.href} className="mb-4 inline-flex min-h-11 items-center text-sm text-muted hover:text-text">
            <span aria-hidden="true">&larr;&nbsp;</span>{back.label}
          </Link>
        )}
        <h1 className="text-3xl md:text-4xl">{title}</h1>
        {intro && <div className="mt-3 max-w-2xl text-[1.05rem] text-muted">{intro}</div>}
        {children}
      </div>
    </div>
  );
}

/** Honesty note next to public figures. Shown only while sample records are loaded; disappears once they are removed. */
export async function SampleNote({ className = "text-sm text-muted" }: { className?: string }) {
  if (!(await isSampleData(await createClient()))) return null;
  return <p className={className}>Some figures, names and dates shown are sample records.</p>;
}

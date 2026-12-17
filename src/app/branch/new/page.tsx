import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { CitizenForm } from "@/features/branch/forms";
import { BranchSteps } from "@/features/branch/steps";

export const metadata: Metadata = { title: "Submit for a citizen" };

export default async function NewAssistedPage() {
  const session = await requireRole(["branch_officer"], "/branch/new");
  const supabase = await createClient();
  const { data: branches } = await supabase.from("branches").select("id, name").order("name");

  return (
    <>
      <StaffNav current="/branch" />
      <div className="container-page max-w-3xl py-8">
        <Link href="/branch" className="text-[0.9rem]">Back to the branch desk</Link>
        <h1 className="mt-2 text-2xl">Submit for a citizen</h1>
        <p className="mt-1 text-muted">Start with the citizen&apos;s details and their consent. You fill in the idea after they confirm.</p>
        <BranchSteps current={1} />
        <CitizenForm branches={branches ?? []} defaultBranch={session.profile?.branch_id ?? null} />
      </div>
    </>
  );
}

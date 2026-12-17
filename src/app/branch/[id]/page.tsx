import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";
import { CitizenForm, CodeForm, IdeaForm, ResendInviteButton, type Field } from "@/features/branch/forms";
import { BranchSteps } from "@/features/branch/steps";

export const metadata: Metadata = { title: "Submit for a citizen" };

/**
 * One assisted idea. Shows whichever step it is at:
 * no consent yet -> citizen form, code not confirmed -> code entry,
 * confirmed draft -> the idea form, submitted -> status and the claim invite.
 */
export default async function AssistedIdeaPage({ params, searchParams }: PageProps<"/branch/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const session = await requireRole(["branch_officer"], `/branch/${id}`);
  const supabase = await createClient();

  const { data: idea } = await supabase
    .from("ideas")
    .select("id, ref, title, stage_key, is_assisted, submitted_by, submitted_at")
    .eq("id", id)
    .maybeSingle();
  if (!idea || !idea.is_assisted || idea.submitted_by !== session.userId) notFound();

  const { data: consent } = await supabase
    .from("assisted_consents")
    .select("citizen_name, citizen_email, otp_verified_at, claimed_at, withdrawn_at")
    .eq("idea_id", id)
    .maybeSingle();

  let body: React.ReactNode;
  let step: 1 | 2 | 3 | 4;

  if (idea.stage_key !== "draft") {
    step = 4;
    body = (
      <div className="grid gap-5">
        {sp.submitted === "1" && (
          <p className="notice notice-pos" role="status">
            Submitted for {consent?.citizen_name ?? "the citizen"}.{" "}
            {sp.invite === "failed" ? "We couldn't send the invite yet. Use the button below to try again." : "We've emailed them an invite to claim the idea."}
          </p>
        )}
        <div className="card grid gap-3 p-5">
          <p className="mono text-[0.9rem]">{idea.ref}</p>
          <h2 className="text-lg">{idea.title}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {consent?.withdrawn_at ? <span className="chip chip-neg">Consent withdrawn</span> : <StageChip stage={idea.stage_key} />}
            {idea.submitted_at && <span className="text-[0.9rem] text-muted">Submitted {formatDate(idea.submitted_at, true)}</span>}
          </div>
          <p className="text-[0.9rem] text-muted">You can see the status of ideas you helped submit. Scores and evaluator comments stay private.</p>
        </div>
        <div className="card grid gap-3 p-5">
          <h2 className="text-lg">Claim invite</h2>
          {consent?.claimed_at ? (
            <p>{consent.citizen_name} claimed the idea on {formatDate(consent.claimed_at)}. They now follow it from their own account.</p>
          ) : (
            <>
              <p>
                {consent?.citizen_name ?? "The citizen"} hasn&apos;t claimed the idea yet. The invite went to <b>{consent?.citizen_email}</b>. Until they claim it, keep them updated from the branch.
              </p>
              <ResendInviteButton ideaId={idea.id} />
            </>
          )}
        </div>
      </div>
    );
  } else if (!consent) {
    step = 1;
    const { data: branches } = await supabase.from("branches").select("id, name").order("name");
    body = (
      <>
        {sp.error === "consent" && (
          <p className="notice notice-neg mb-5" role="alert">The draft was started but we couldn&apos;t send the consent code. Check the details and try again.</p>
        )}
        <CitizenForm ideaId={idea.id} branches={branches ?? []} defaultBranch={session.profile?.branch_id ?? null} />
      </>
    );
  } else if (!consent.otp_verified_at) {
    step = 2;
    body = <CodeForm ideaId={idea.id} email={consent.citizen_email} />;
  } else {
    step = 3;
    const { data: rows } = await supabase
      .from("form_fields")
      .select("key, label, help, kind, options, required")
      .eq("track_key", "citizen")
      .eq("active", true)
      .order("step")
      .order("position");
    const fields: Field[] = (rows ?? []).map((r) => ({
      ...r,
      options: Array.isArray(r.options) ? (r.options as unknown[]).map(String) : [],
    }));
    body = (
      <>
        <p className="notice notice-pos mb-5">{consent.citizen_name} confirmed consent. Now fill in the idea with them.</p>
        <IdeaForm ideaId={idea.id} fields={fields} />
      </>
    );
  }

  return (
    <>
      <StaffNav current="/branch" />
      <div className="container-page max-w-3xl py-8">
        <Link href="/branch" className="text-[0.9rem]">Back to the branch desk</Link>
        <h1 className="mt-2 text-2xl">
          Submit for a citizen{consent?.citizen_name ? `: ${consent.citizen_name}` : ""}
        </h1>
        <p className="mono mt-1 text-[0.9rem] text-muted">{idea.ref}</p>
        <BranchSteps current={step} />
        {body}
      </div>
    </>
  );
}

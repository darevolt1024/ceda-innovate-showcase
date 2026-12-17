import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { daysBetween, formatDate } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";
import { AppealForm } from "@/features/evaluation/appeal-form";

export const metadata: Metadata = { title: "Decline review" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OUTCOME_TEXT: Record<string, string> = { upheld: "Decline upheld", overturned: "Overturned: back to the committee", re_evaluate: "Sent back for re-evaluation" };

/** A decline review, for the committee member assigned to hear it. */
export default async function ReviewPage(props: PageProps<"/staff/reviews/[id]">) {
  const { id } = await props.params;
  const session = await requireRole(["committee"], `/staff/reviews/${id}`);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();

  const { data: appeal } = await supabase
    .from("appeals")
    .select("id, idea_id, decision_id, grounds_type, grounds_text, requested_at, deadline_at, reviewer_id, outcome, outcome_reason, decided_at, ideas!inner(ref, title, stage_key)")
    .eq("id", id)
    .maybeSingle();
  if (!appeal) notFound();

  const [{ data: decision }, { data: reasonRows }] = await Promise.all([
    supabase.from("decisions").select("rationale, suggested_next_step, public_source, decided_by, created_at").eq("id", appeal.decision_id).maybeSingle(),
    supabase.from("decision_reasons").select("decline_reasons(label)").eq("decision_id", appeal.decision_id),
  ]);
  const reasons = (reasonRows ?? []).map((r) => r.decline_reasons?.label).filter(Boolean) as string[];
  const isReviewer = appeal.reviewer_id === session.userId;
  const ownDecision = decision?.decided_by === session.userId;
  // Target turnaround is 14 days from the request (confirm with CEDA).
  const targetDays = 14 - daysBetween(appeal.requested_at);

  return (
    <>
      <StaffNav current="/staff/committee" />
      <div className="container-page py-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl">Decline review</h1>
          <Link href="/staff/committee" className="text-sm">All committee work</Link>
        </div>
        <p className="mt-1">
          <span className="mono">{appeal.ideas.ref}</span> · {appeal.ideas.title} <StageChip stage={appeal.ideas.stage_key} />
        </p>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
          <div className="grid min-w-0 gap-6">
            <section className="card p-5" aria-labelledby="orig-h">
              <h2 id="orig-h" className="text-lg">The original decision</h2>
              {decision ? (
                <div className="mt-3 grid gap-2 text-sm">
                  <p className="text-muted">Declined on {formatDate(decision.created_at)}</p>
                  {reasons.length > 0 && (
                    <ul className="list-disc pl-5">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                  )}
                  <p className="whitespace-pre-line">{decision.rationale}</p>
                  {decision.public_source && <p><span className="text-muted">Public source:</span> {decision.public_source}</p>}
                  {decision.suggested_next_step && <p><span className="text-muted">Suggested next step:</span> {decision.suggested_next_step}</p>}
                </div>
              ) : (
                <p className="mt-3 text-muted">The original decision could not be loaded.</p>
              )}
            </section>

            <section className="card p-5" aria-labelledby="grounds-h">
              <h2 id="grounds-h" className="text-lg">The innovator&apos;s grounds</h2>
              <p className="mt-2 text-sm font-semibold">{appeal.grounds_type === "new_information" ? "New information" : "The process wasn't followed"}</p>
              <p className="mt-1 whitespace-pre-line text-sm">{appeal.grounds_text}</p>
              <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">Requested</dt><dd>{formatDate(appeal.requested_at, true)}</dd>
                <dt className="text-muted">Review window closed</dt><dd>{formatDate(appeal.deadline_at)}</dd>
                <dt className="text-muted">Target turnaround</dt>
                <dd>{appeal.outcome ? "Done" : targetDays >= 0 ? `${targetDays} days left of 14 (sample target)` : `${-targetDays} days past the 14-day target`}</dd>
              </dl>
            </section>
          </div>

          <section className="card min-w-0 p-5" aria-labelledby="outcome-h">
            <h2 id="outcome-h" className="text-lg">Outcome</h2>
            <div className="mt-3">
              {appeal.outcome ? (
                <div className="grid gap-2 text-sm">
                  <p className="notice notice-pos"><b>{OUTCOME_TEXT[appeal.outcome] ?? appeal.outcome}</b>{appeal.decided_at ? ` on ${formatDate(appeal.decided_at)}` : ""}.</p>
                  {appeal.outcome_reason && <p className="whitespace-pre-line">{appeal.outcome_reason}</p>}
                </div>
              ) : !isReviewer ? (
                <p className="text-muted">This review is assigned to another committee member. Only they can decide it.</p>
              ) : ownDecision ? (
                <p className="text-muted">You took the original decision, so you can&apos;t hear this review. Ask the Innovation Unit to reassign it.</p>
              ) : (
                <AppealForm appealId={appeal.id} />
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

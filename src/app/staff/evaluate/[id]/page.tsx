import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTime, TRACK_LABEL } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { CoiForm } from "@/features/evaluation/coi-form";
import { IdeaRead } from "@/features/evaluation/idea-read";
import { Rubric, type Criterion } from "@/features/evaluation/rubric";
import { BriefPanel } from "@/features/evaluation/brief-panel";
import { SimilarIdeas } from "@/features/evaluation/similar-ideas";
import { ScorecardTable } from "@/features/evaluation/scorecard";
import { Thread } from "@/features/evaluation/thread";
import { loadIdeaForStaff, loadScorecard, loadSimilar } from "@/features/evaluation/load";

export const metadata: Metadata = { title: "Score an idea" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EvaluateIdea(props: PageProps<"/staff/evaluate/[id]">) {
  const { id } = await props.params;
  const path = `/staff/evaluate/${id}`;
  const session = await requireRole(["evaluator"], path);
  const supabase = await createClient();

  const { data: assignment } = UUID.test(id)
    ? await supabase
        .from("assignments")
        .select("coi_status, submitted_at, overall_comment")
        .eq("idea_id", id)
        .eq("evaluator_id", session.userId)
        .maybeSingle()
    : { data: null };

  // Not assigned: refuse, say nothing about the idea, and record the attempt.
  if (!assignment) {
    if (UUID.test(id)) await supabase.rpc("log_event", { p_action: "evaluator_access_refused", p_idea: id });
    return (
      <Shell>
        <div className="card max-w-2xl border-warn-line p-5">
          <h1 className="text-xl">You can&apos;t open this idea</h1>
          <p className="mt-2">It isn&apos;t assigned to you. Only evaluators the Innovation Unit assigns, and who declare no conflict of interest, can read an idea. Nothing about it is shown here.</p>
          <p className="mt-2 text-sm text-muted">The database refused this request, not just the screen. The attempt was recorded in the audit trail.</p>
          <Link href="/staff/evaluate" className="btn btn-secondary mt-4">Back to your assignments</Link>
        </div>
      </Shell>
    );
  }

  if (assignment.coi_status === "declared") {
    return (
      <Shell>
        <div className="card max-w-2xl p-5">
          <h1 className="text-xl">Conflict recorded</h1>
          <p className="mt-2">You declared a conflict of interest, so you won&apos;t see this idea. The Innovation Unit will assign another evaluator.</p>
          <Link href="/staff/evaluate" className="btn btn-secondary mt-4">Back to your assignments</Link>
        </div>
      </Shell>
    );
  }

  const loaded = await loadIdeaForStaff(supabase, id);
  if (!loaded) {
    return (
      <Shell>
        <div className="card max-w-2xl p-5">
          <h1 className="text-xl">We couldn&apos;t load this idea</h1>
          <p className="mt-2">It may have been withdrawn. Check your assignments for the latest status.</p>
          <Link href="/staff/evaluate" className="btn btn-secondary mt-4">Back to your assignments</Link>
        </div>
      </Shell>
    );
  }
  const { idea } = loaded;

  // Step 1: conflict of interest gate. Only the reference and track are shown.
  if (assignment.coi_status === "pending") {
    return (
      <Shell>
        <h1 className="text-2xl">Idea <span className="mono">{idea.ref}</span></h1>
        <p className="mb-6 mt-1 text-muted">{TRACK_LABEL[idea.track_key] ?? idea.track_key}</p>
        <CoiForm ideaId={id} />
      </Shell>
    );
  }

  // Step 2: the workspace.
  const submitted = !!assignment.submitted_at;
  const [{ data: criteria }, { data: myScores }, similar, card, { data: messages }] = await Promise.all([
    supabase.from("criteria").select("key, label, description, weight").eq("active", true).order("position"),
    supabase.from("scores").select("criterion_key, score, comment").eq("idea_id", id).eq("evaluator_id", session.userId),
    loadSimilar(supabase, id),
    submitted ? loadScorecard(supabase, id) : Promise.resolve(null),
    supabase.from("idea_messages").select("id, from_ceda, kind, body, created_at").eq("idea_id", id).order("created_at"),
  ]);

  const initial = Object.fromEntries((myScores ?? []).map((s) => [s.criterion_key, { score: s.score, comment: s.comment }]));
  const canScore = !submitted && idea.stage_key === "evaluation";
  const lockedReason = submitted
    ? `You submitted your scores${assignment.submitted_at ? ` at ${formatTime(assignment.submitted_at)}` : ""}. They are locked.`
    : idea.stage_key === "feedback"
      ? "The innovator has been asked for more information, so the clock is paused. Your saved scores are kept, and you can re-score when the new version arrives."
      : `This idea is not in evaluation right now, so scores can't be changed.`;

  const text = loaded.version ? [loaded.version.title, loaded.version.summary, ...Object.values(loaded.version.answers).map(String)].join(" ") : "";
  const hasInstructionText = /ignore (all |any )?(previous|prior|above) instructions|rate this \d+\s*\/\s*10/i.test(text);

  return (
    <Shell>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl">Score <span className="mono">{idea.ref}</span></h1>
        <Link href="/staff/evaluate" className="text-sm">All assignments</Link>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section className="card min-w-0 p-5" aria-labelledby="idea-h">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="idea-h" className="text-lg">The idea</h2>
            <span className="text-sm text-muted">Innovator&apos;s name hidden</span>
          </div>
          {loaded.versionNo > 1 && (
            <p className="notice notice-info mt-3 text-sm">
              <b>Version {loaded.versionNo}.</b> The innovator answered CEDA&apos;s question and resubmitted.
              {loaded.changed.length > 0 ? ` Changed: ${loaded.changed.join(", ")}.` : ""} Earlier scores are kept.
            </p>
          )}
          <div className="mt-4">
            {loaded.version ? (
              <IdeaRead version={loaded.version} versionNo={loaded.versionNo} fields={loaded.fields} attachments={loaded.attachments} context={loaded.context} />
            ) : (
              <p className="text-muted">The submitted version could not be loaded.</p>
            )}
          </div>
          <BriefPanel ideaId={id} hasInstructionText={hasInstructionText} />
          <SimilarIdeas rows={similar} />
        </section>

        <div className="min-w-0">
          <Rubric
            ideaId={id}
            criteria={(criteria ?? []) as Criterion[]}
            initial={initial}
            initialOverall={assignment.overall_comment ?? ""}
            locked={!canScore}
            lockedReason={lockedReason}
          />
          {submitted && card && (
            <section className="card mt-6 p-5" aria-labelledby="card-h">
              <h2 id="card-h" className="text-lg">Everyone&apos;s scores</h2>
              <p className="mb-3 mt-1 text-sm text-muted">Visible now that you have submitted your own.</p>
              <ScorecardTable card={card} viewerId={session.userId} showNames={false} />
            </section>
          )}
        </div>
      </div>

      <Thread ideaId={id} messages={messages ?? []} back={path} />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StaffNav current="/staff/evaluate" />
      <div className="container-page py-8">{children}</div>
    </>
  );
}

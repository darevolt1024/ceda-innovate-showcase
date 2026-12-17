import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, TRACK_LABEL } from "@/lib/format";
import { StageChip } from "@/components/ui/stage-chip";
import { StatusTimeline, HistoryList } from "@/features/idea-detail/status-timeline";
import { VersionDiff } from "@/features/idea-detail/version-diff";
import { PathwayCard, type MyPathway } from "@/features/idea-detail/pathway-card";
import { DeclineCard, type DeclineInfo, type AppealInfo } from "@/features/idea-detail/decline-card";
import { ReplyForm, WithdrawButton } from "@/features/idea-detail/forms";
import { LiveRefresh } from "@/features/idea-detail/live-refresh";
import { PrintStyles } from "@/features/idea-detail/print-styles";

export const metadata = { title: "Your idea" };

const IN_PROGRESS = ["submitted", "screening", "evaluation", "adjudication", "feedback", "approved", "piloting", "under_review"];

/** Plain-words explanation of what is happening now, for stages without their own panel. */
const STAGE_NOTE: Record<string, { h: string; p: string }> = {
  submitted: { h: "Your idea is with the Innovation Unit", p: "They check every new idea within 3 working days, then assign at least two evaluators. You'll get an alert at each stage." },
  screening: { h: "Your idea is with the Innovation Unit", p: "They're checking it fits the track, then they assign at least two evaluators. You'll get an alert at each stage." },
  evaluation: { h: "Your idea is being scored", p: "At least two evaluators score it on CEDA's six criteria. They don't see your name." },
  adjudication: { h: "Your idea is with the committee", p: "The scores are in. The committee will approve it, decline it with reasons, or ask you for more information." },
  approved: { h: "Your idea was approved", p: "The committee is confirming your next step. You'll get an alert when it's ready." },
  piloting: { h: "Your idea is in progress", p: "Your idea is being put into practice. Progress is recorded here." },
  implemented: { h: "Your idea has been implemented", p: "Thank you. Your idea is now part of how things work." },
  awarded: { h: "Your idea was awarded", p: "Congratulations. CEDA has recognised your idea." },
  withdrawn: { h: "This idea was withdrawn", p: "CEDA is no longer reviewing it. Your receipts still prove what you sent and when." },
};

export default async function IdeaDetailPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const { submitted } = await searchParams;
  const session = await requireUser(`/portal/ideas/${id}`);
  const supabase = await createClient();

  // Not a UUID: treat as not found rather than letting Postgres raise an error.
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  // RLS decides visibility: if the row doesn't come back, this user may not see it.
  const { data: idea } = await supabase.from("ideas")
    .select("id, ref, title, track_key, stage_key, challenge_id, current_version, info_loops, submitted_at, owner_id")
    .eq("id", id).maybeSingle();
  if (!idea) notFound();

  const isOwner = idea.owner_id === session.userId;
  const stage = idea.stage_key;

  const [historyRes, messagesRes, receiptsRes, versionsRes, pathwayRes, challengeRes, fieldsRes, declineRes] = await Promise.all([
    supabase.from("stage_history").select("id, from_stage, to_stage, note, created_at").eq("idea_id", id).order("created_at"),
    supabase.from("idea_messages").select("id, from_ceda, kind, body, created_at").eq("idea_id", id).order("created_at"),
    supabase.from("idea_receipts").select("id, version_no, sha256, issued_at").eq("idea_id", id).order("version_no"),
    idea.current_version > 1
      ? supabase.from("idea_versions").select("version_no, title, summary, answers").eq("idea_id", id).order("version_no", { ascending: false }).limit(2)
      : Promise.resolve({ data: null }),
    supabase.rpc("my_pathway", { p_idea: id }),
    idea.challenge_id
      ? supabase.from("challenges").select("id, title").eq("id", idea.challenge_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("form_fields").select("key, label").eq("track_key", idea.track_key),
    stage === "declined" || stage === "under_review"
      ? supabase.from("decisions").select("id, rationale, suggested_next_step, created_at").eq("idea_id", id).eq("outcome", "decline")
          .order("created_at", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const history = historyRes.data ?? [];
  const messages = messagesRes.data ?? [];
  const receipts = receiptsRes.data ?? [];
  const versions = versionsRes.data ?? [];
  const pathway = (pathwayRes.data ?? null) as MyPathway | null;
  const challenge = challengeRes.data;
  const labels = Object.fromEntries((fieldsRes.data ?? []).map((f) => [f.key, f.label]));

  // Decline reasons and any review request.
  let decline: DeclineInfo | null = null;
  let appeal: AppealInfo = null;
  if (declineRes.data) {
    const d = declineRes.data;
    const [{ data: reasonRows }, { data: appealRow }] = await Promise.all([
      supabase.from("decision_reasons").select("reason_code").eq("decision_id", d.id),
      supabase.from("appeals").select("requested_at, grounds_type, outcome, outcome_reason, decided_at").eq("decision_id", d.id).maybeSingle(),
    ]);
    const codes = (reasonRows ?? []).map((r) => r.reason_code);
    const { data: reasonLabels } = codes.length
      ? await supabase.from("decline_reasons").select("code, label").in("code", codes)
      : { data: [] as { code: string; label: string }[] };
    decline = {
      decidedAt: d.created_at, rationale: d.rationale, nextStep: d.suggested_next_step,
      reasons: (reasonLabels ?? []).map((r) => r.label),
    };
    appeal = appealRow ?? null;
  }

  const latestReceipt = receipts[receipts.length - 1];
  const latestQuestion = [...messages].reverse().find((m) => m.kind === "info_request");
  const note = STAGE_NOTE[stage];

  return (
    <div className="container-page py-8 sm:py-10">
      <PrintStyles />
      <LiveRefresh userId={session.userId} ideaId={id} />

      <p className="print:hidden"><Link href="/portal" className="text-sm underline">Back to my ideas</Link></p>

      {/* Header */}
      <header className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mono text-sm text-muted">{idea.ref}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl break-words">{idea.title || "Untitled idea"}</h1>
          <p className="mt-1 text-sm text-muted">
            {TRACK_LABEL[idea.track_key] ?? idea.track_key} track
            {" · "}
            {challenge ? <>Answers the <Link href={`/challenges/${challenge.id}`} className="underline">{challenge.title}</Link> challenge</> : "Open idea"}
            {idea.current_version > 0 && ` · version ${idea.current_version}`}
          </p>
        </div>
        <StageChip stage={stage} />
      </header>

      {submitted === "1" && latestReceipt && (
        <div className="notice notice-pos mt-5" role="status">
          <p className="font-semibold">We&apos;ve received your idea</p>
          <p className="mt-1 text-sm">
            Receipt <span className="mono">{latestReceipt.id}</span>, issued {formatDate(latestReceipt.issued_at, true)} (Gaborone time).{" "}
            <Link href={`/portal/ideas/${id}/receipt?r=${latestReceipt.id}`} className="underline">View your receipt</Link>
          </p>
        </div>
      )}

      {/* Progress */}
      <section className="card mt-6 p-5" aria-labelledby="progress-h">
        <h2 id="progress-h" className="mb-4 text-xl">Progress</h2>
        <StatusTimeline stage={stage} history={history} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="grid min-w-0 content-start gap-6 lg:col-span-2">
          {/* Action needed */}
          {stage === "feedback" && (
            <section className="card border-l-4 border-l-warn-line p-5" aria-labelledby="feedback-h">
              <h2 id="feedback-h" className="text-xl">CEDA needs more information</h2>
              {latestQuestion ? (
                <blockquote className="mt-3 whitespace-pre-wrap border-l-2 border-border pl-3">{latestQuestion.body}</blockquote>
              ) : (
                <p className="mt-3">The evaluators asked for more information. Check the messages below.</p>
              )}
              {latestQuestion && <p className="mt-1 text-sm text-muted">Asked {formatDate(latestQuestion.created_at, true)}</p>}
              <p className="mt-3 text-sm">The review clock is paused until you resubmit. Feedback rounds used: {idea.info_loops} of 2.</p>
              {isOwner && <p className="mt-4"><Link href={`/portal/ideas/${id}/edit`} className="btn btn-primary">Update and resubmit</Link></p>}
            </section>
          )}

          {/* Decline and review */}
          {decline && <DeclineCard ideaId={id} stage={stage} decline={decline} appeal={isOwner ? appeal : null} />}

          {/* Pathway */}
          {pathway && pathway.route && <PathwayCard ideaId={id} track={idea.track_key} pathway={pathway} />}

          {/* What's happening now, when no panel above explains it */}
          {note && !(pathway && pathway.route) && (
            <section className="card p-5">
              <h2 className="text-xl">{note.h}</h2>
              <p className="mt-2">{note.p}</p>
            </section>
          )}

          {/* Secure thread */}
          {isOwner && (
            <section className="card p-5" aria-labelledby="thread-h">
              <h2 id="thread-h" className="text-xl">Messages</h2>
              <p className="mt-1 text-sm text-muted">Private between you and the CEDA team. Evaluators don&apos;t see your name.</p>
              {messages.length === 0 ? (
                <p className="mt-4">No messages yet. If you have a question about your idea, write to the CEDA team below.</p>
              ) : (
                <ol className="mt-4 grid gap-3" role="log" aria-label="Messages with CEDA">
                  {messages.map((m) => (
                    <li key={m.id} className={`rounded-[var(--radius-card)] border p-3 ${m.from_ceda ? "border-border bg-raised" : "border-border bg-surface sm:ml-8"}`}>
                      <p className="text-sm text-muted">
                        <span className="font-semibold text-text">{m.from_ceda ? "CEDA team" : "You"}</span>
                        {" · "}{formatDate(m.created_at, true)}
                        {m.kind === "info_request" && <span className="chip chip-warn ml-2">More information requested</span>}
                        {m.kind === "resubmission_note" && <span className="chip chip-info ml-2">Resubmission note</span>}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>
                    </li>
                  ))}
                </ol>
              )}
              {stage !== "withdrawn" && <ReplyForm ideaId={id} />}
            </section>
          )}

          {/* What changed */}
          {versions.length === 2 && (
            <section className="card p-5" aria-labelledby="diff-h">
              <h2 id="diff-h" className="text-xl">What changed</h2>
              <div className="mt-3">
                <VersionDiff before={versions[1]} after={versions[0]} labels={labels} />
              </div>
            </section>
          )}
        </div>

        <aside className="grid min-w-0 content-start gap-6">
          {/* Receipts */}
          <section className="card p-5" aria-labelledby="receipts-h">
            <h2 id="receipts-h" className="text-xl">Your receipts</h2>
            {receipts.length === 0 ? (
              <p className="mt-2 text-sm">You get a receipt when you submit.</p>
            ) : (
              <ul className="mt-3 grid gap-3">
                {receipts.map((r) => (
                  <li key={r.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                    <Link href={`/portal/ideas/${id}/receipt?r=${r.id}`} className="mono font-semibold underline">{r.id}</Link>
                    <p className="text-sm text-muted">Version {r.version_no} · {formatDate(r.issued_at, true)}</p>
                    <p className="mono text-sm text-muted" title={r.sha256}>SHA-256 {r.sha256.slice(0, 12)}…</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Full history */}
          <section className="card p-5" aria-labelledby="history-h">
            <h2 id="history-h" className="text-xl">History</h2>
            <div className="mt-3"><HistoryList history={history} /></div>
          </section>

          {isOwner && IN_PROGRESS.includes(stage) && (
            <section className="card p-5 print:hidden">
              <h2 className="text-lg">Changed your mind?</h2>
              <p className="mt-1 mb-3 text-sm">You can withdraw your idea while it&apos;s in progress.</p>
              <WithdrawButton ideaId={id} ideaRef={idea.ref} />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

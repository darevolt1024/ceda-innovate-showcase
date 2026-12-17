import { formatDate } from "@/lib/format";
import { AppealForm } from "./forms";

export type DeclineInfo = {
  decidedAt: string;
  rationale: string;
  nextStep: string | null;
  reasons: string[];
};

export type AppealInfo = {
  requested_at: string;
  grounds_type: string;
  outcome: string | null;
  outcome_reason: string | null;
  decided_at: string | null;
} | null;

const DAY = 86_400_000;
const GROUNDS: Record<string, string> = { new_information: "New information", process_not_followed: "The process wasn't followed" };
const OUTCOME: Record<string, string> = {
  upheld: "The original decision stands.",
  overturned: "The decision was overturned. Your idea is back with the committee.",
  re_evaluate: "Your idea was sent back for a fresh evaluation.",
};

/** Committee decision for a declined idea, plus the 30-day review route. */
export function DeclineCard({ ideaId, stage, decline, appeal }: { ideaId: string; stage: string; decline: DeclineInfo; appeal: AppealInfo }) {
  const deadline = new Date(new Date(decline.decidedAt).getTime() + 30 * DAY);
  const daysLeft = daysUntil(deadline);
  const windowOpen = daysLeft > 0;

  return (
    <section className="card p-5" aria-labelledby="decline-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="decline-h" className="text-xl">Committee decision</h2>
        <span className="chip chip-neg">Declined · {formatDate(decline.decidedAt)}</span>
      </div>
      <p className="mt-3">The committee decided not to take this idea forward now. These are its reasons:</p>
      {decline.reasons.length > 0 && (
        <ul className="mt-2 list-disc pl-5">
          {decline.reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      <p className="mt-3"><span className="font-semibold">Committee note:</span> {decline.rationale}</p>
      {decline.nextStep && <p className="mt-2"><span className="font-semibold">Suggested next step:</span> {decline.nextStep}</p>}

      <div className="mt-5 border-t border-border pt-4">
        {stage === "under_review" && appeal && (
          <div className="notice notice-info">
            <p className="font-semibold">Review requested on {formatDate(appeal.requested_at)}</p>
            <p className="text-sm">Grounds: {GROUNDS[appeal.grounds_type] ?? appeal.grounds_type}. A committee member who wasn&apos;t part of the first decision is looking again. Target turnaround is 14 days (to be confirmed with CEDA).</p>
          </div>
        )}
        {stage === "declined" && appeal && (
          <div className="notice notice-info">
            <p className="font-semibold">Review decided{appeal.decided_at ? ` on ${formatDate(appeal.decided_at)}` : ""}</p>
            <p className="text-sm">{appeal.outcome ? OUTCOME[appeal.outcome] : "Your review is in progress."} {appeal.outcome_reason}</p>
          </div>
        )}
        {stage === "declined" && !appeal && windowOpen && (
          <div className="grid gap-3">
            <h3 className="text-lg">Think something was missed?</h3>
            <p className="text-sm">
              You can ask for a review until <span className="font-semibold">{formatDate(deadline.toISOString())}</span> ({daysLeft} {daysLeft === 1 ? "day" : "days"} left).
              You can ask once. It works like CEDA&apos;s appeals procedure for declined loans.
            </p>
            <AppealForm ideaId={ideaId} />
          </div>
        )}
        {stage === "declined" && !appeal && !windowOpen && (
          <p className="text-sm text-muted">The 30-day review window closed on {formatDate(deadline.toISOString())}, so a review can no longer be requested. You&apos;re welcome to submit a new idea.</p>
        )}
      </div>
    </section>
  );
}

/** Whole days from now until `when`. This is a server component, so "now" is the request time. */
function daysUntil(when: Date): number {
  return Math.ceil((when.getTime() - Date.now()) / DAY);
}

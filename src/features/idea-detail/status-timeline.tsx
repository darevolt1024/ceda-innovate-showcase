import { formatDate, STAGE_LABEL } from "@/lib/format";

export type HistoryRow = { id: number; from_stage: string | null; to_stage: string; note: string | null; created_at: string };

/** The five public stages from the brief, and which internal stages belong to each. */
const PUBLIC_STEPS = [
  { label: "Submission", stages: ["submitted"] },
  { label: "Review", stages: ["screening", "evaluation", "adjudication", "under_review"] },
  { label: "Feedback", stages: ["feedback"] },
  { label: "Approval", stages: ["approved", "piloting", "implemented"] },
  { label: "Award", stages: ["awarded"] },
];

type StepState = "done" | "current" | "future" | "skipped";

function stepIndex(stage: string): number {
  return PUBLIC_STEPS.findIndex((s) => s.stages.includes(stage));
}

/** Work out what each public step should show, from the current stage and the history. */
function buildSteps(stage: string, history: HistoryRow[]) {
  const visited = new Set(history.map((h) => h.to_stage));
  const closed = stage === "declined" || stage === "withdrawn";

  // For a closed idea, "current" is the furthest step it reached before closing.
  let currentIdx = stepIndex(stage);
  if (closed) {
    currentIdx = -1;
    for (const h of history) {
      const i = stepIndex(h.to_stage);
      if (i > currentIdx && h.to_stage !== "feedback") currentIdx = i;
    }
  }

  return PUBLIC_STEPS.map((step, i) => {
    // First time the idea entered any internal stage of this step.
    const entered = history.find((h) => step.stages.includes(h.to_stage));
    let state: StepState;
    if (step.label === "Feedback") {
      if (stage === "feedback") state = "current";
      else if (visited.has("feedback")) state = "done";
      else state = currentIdx > i ? "skipped" : "future";
    } else if (closed) {
      state = i <= currentIdx ? "done" : "future";
    } else if (i < currentIdx) state = "done";
    else if (i === currentIdx) state = "current";
    else state = "future";

    const detail = state === "current" ? STAGE_LABEL[stage] ?? stage
      : state === "skipped" ? "Not needed"
      : null;
    return { label: step.label, state, date: entered && state !== "future" ? entered.created_at : null, detail };
  });
}

const markerClass: Record<StepState, string> = {
  done: "bg-positive border-positive text-on-primary",
  current: "bg-primary border-primary text-on-primary",
  future: "bg-surface border-control text-faint",
  skipped: "bg-surface border-border text-faint",
};

export function StatusTimeline({ stage, history }: { stage: string; history: HistoryRow[] }) {
  const steps = buildSteps(stage, history);
  const closingRow = [...history].reverse().find((h) => h.to_stage === stage);

  return (
    <div>
      <ol className="grid gap-4 md:grid-cols-5 md:gap-2" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s.label} className="flex gap-3 md:flex-col md:gap-2" aria-current={s.state === "current" ? "step" : undefined}>
            <div className="flex items-center md:w-full">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${markerClass[s.state]}`} aria-hidden="true">
                {s.state === "done" ? (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
                ) : i + 1}
              </span>
              {i < steps.length - 1 && <span className={`hidden h-0.5 flex-1 md:block ${s.state === "done" ? "bg-positive" : "bg-border"}`} aria-hidden="true" />}
            </div>
            <div className="min-w-0">
              <p className={`font-semibold ${s.state === "future" || s.state === "skipped" ? "text-faint" : ""}`}>
                {s.label}
                <span className="sr-only">
                  {s.state === "done" ? ", done" : s.state === "current" ? ", current step" : s.state === "skipped" ? ", not needed" : ", upcoming"}
                </span>
              </p>
              {s.detail && <p className={`text-sm ${s.state === "current" ? "text-primary font-medium" : "text-faint"}`}>{s.detail}</p>}
              {s.date && <p className="text-sm text-muted">{formatDate(s.date, true)}</p>}
            </div>
          </li>
        ))}
      </ol>
      {stage === "declined" && closingRow && (
        <p className="notice notice-neg mt-4 text-sm">Closed on {formatDate(closingRow.created_at)}. The committee declined this idea. The reasons are below.</p>
      )}
      {stage === "withdrawn" && closingRow && (
        <p className="notice notice-info mt-4 text-sm">Withdrawn on {formatDate(closingRow.created_at)}. {closingRow.note}</p>
      )}
    </div>
  );
}

/** The full stage history, newest first. */
export function HistoryList({ history }: { history: HistoryRow[] }) {
  if (history.length === 0) return <p className="text-sm text-muted">No changes recorded yet.</p>;
  return (
    <ol className="grid gap-3">
      {[...history].reverse().map((h) => (
        <li key={h.id} className="border-l-2 border-border pl-3">
          <p className="font-medium">{STAGE_LABEL[h.to_stage] ?? h.to_stage}</p>
          <p className="text-sm text-muted">
            {formatDate(h.created_at, true)}
            {h.note ? ` · ${h.note}` : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}

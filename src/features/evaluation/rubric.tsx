"use client";
import { useState, useTransition } from "react";
import { formatTime } from "@/lib/format";
import { saveScore, submitScores } from "./actions";

export type Criterion = { key: string; label: string; description: string; weight: number };
type Saved = Record<string, { score: number; comment: string | null }>;

const ANCHOR: Record<number, string> = {
  1: "1: Not shown",
  2: "2: Weakly shown",
  3: "3: Partly shown",
  4: "4: Well shown",
  5: "5: Clearly shown with evidence",
};

/**
 * Scoring form: 1 to 5 per criterion, saved on every click, with a live weighted total.
 * Keyboard: with focus anywhere in a criterion, press 1 to 5 to score it.
 * Total = sum(score x weight) / sum(all weights) x 20, the same formula as idea_scorecard().
 */
export function Rubric({
  ideaId,
  criteria,
  initial,
  initialOverall,
  locked,
  lockedReason,
}: {
  ideaId: string;
  criteria: Criterion[];
  initial: Saved;
  initialOverall: string;
  locked: boolean;
  lockedReason?: string;
}) {
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v.score])),
  );
  const [comments, setComments] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v.comment ?? ""])),
  );
  const [overall, setOverall] = useState(initialOverall);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  const [saving, startSaving] = useTransition();
  const [submitting, startSubmitting] = useTransition();

  const totalWeight = criteria.reduce((a, c) => a + Number(c.weight), 0) || 1;
  const scoredCount = criteria.filter((c) => scores[c.key]).length;
  const total = criteria.reduce((a, c) => a + (scores[c.key] ?? 0) * Number(c.weight), 0) / totalWeight * 20;

  function save(key: string, score: number, comment: string) {
    startSaving(async () => {
      const res = await saveScore({ ideaId, criterion: key, score, comment });
      if (res.ok) {
        setError("");
        setSavedAt(res.savedAt ?? new Date().toISOString());
      } else setError(res.error ?? "We couldn't save that score.");
    });
  }

  function pick(key: string, score: number) {
    if (locked) return;
    setScores((s) => ({ ...s, [key]: score }));
    setMissing((m) => m.filter((k) => k !== key));
    save(key, score, comments[key] ?? "");
  }

  function onKey(e: React.KeyboardEvent, key: string) {
    if (locked) return;
    if ((e.target as HTMLElement).tagName === "TEXTAREA") return;
    if (/^[1-5]$/.test(e.key)) {
      e.preventDefault();
      const n = Number(e.key);
      pick(key, n);
      document.getElementById(`s-${key}-${n}`)?.focus();
    }
  }

  function submit() {
    const notScored = criteria.filter((c) => !scores[c.key]).map((c) => c.key);
    if (notScored.length) {
      setMissing(notScored);
      setError(`Score ${criteria.filter((c) => notScored.includes(c.key)).map((c) => c.label.toLowerCase()).join(", ")} before you submit.`);
      document.getElementById(`s-${notScored[0]}-1`)?.focus();
      return;
    }
    startSubmitting(async () => {
      const res = await submitScores({ ideaId, overall });
      if (!res.ok) setError(res.error ?? "We couldn't submit your scores.");
    });
  }

  return (
    <section className="card" aria-labelledby="rubric-h">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-5 py-4">
        <h2 id="rubric-h" className="text-lg">Your scores</h2>
        <span className="text-sm text-muted" aria-live="polite">
          {scoredCount} of {criteria.length} scored
          {!locked && (saving ? " · Saving…" : savedAt ? ` · Saved ${formatTime(savedAt)}` : "")}
        </span>
      </header>

      {locked && lockedReason && <p className="notice notice-info mx-5 mt-4 text-sm">{lockedReason}</p>}

      <div className="px-5">
        {criteria.map((c) => {
          const value = scores[c.key];
          const isMissing = missing.includes(c.key);
          return (
            <fieldset
              key={c.key}
              className="border-b border-rule py-4 last:border-b-0"
              onKeyDown={(e) => onKey(e, c.key)}
              aria-describedby={isMissing ? "rubric-error" : undefined}
              aria-invalid={isMissing || undefined}
            >
              <legend className="flex w-full justify-between gap-2 font-semibold">
                <span>{c.label}</span>
                <span className="text-sm font-medium text-muted">{Number(c.weight)}% weight</span>
              </legend>
              <p className="text-sm text-muted">{c.description}</p>
              <div className="mt-3 grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="relative">
                    <input
                      id={`s-${c.key}-${n}`}
                      type="radio"
                      name={`score-${c.key}`}
                      value={n}
                      checked={value === n}
                      disabled={locked}
                      onChange={() => pick(c.key, n)}
                      aria-label={ANCHOR[n]}
                      className="peer sr-only"
                    />
                    <span
                      className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[5px] border font-semibold tabular-nums transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-disabled:cursor-not-allowed ${
                        isMissing ? "border-negative" : "border-control hover:border-text"
                      }`}
                      aria-hidden="true"
                    >
                      {n}
                    </span>
                  </label>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden="true">
                <span>1 Not shown</span><span>3 Partly</span><span>5 Clear evidence</span>
              </div>
              <p className="mt-1 min-h-5 text-sm text-muted">{value ? ANCHOR[value] : ""}</p>

              <label htmlFor={`c-${c.key}`} className="field-label mt-2 text-sm">Comment (optional)</label>
              <textarea
                id={`c-${c.key}`}
                className="input min-h-16 text-sm"
                style={{ minHeight: "4rem" }}
                value={comments[c.key] ?? ""}
                disabled={locked}
                maxLength={2000}
                onChange={(e) => setComments((m) => ({ ...m, [c.key]: e.target.value }))}
                onBlur={() => {
                  if (!locked && value) save(c.key, value, comments[c.key] ?? "");
                }}
              />
              {!locked && !value && comments[c.key] && (
                <p className="field-help">Choose a score first. Your comment is saved with it.</p>
              )}
            </fieldset>
          );
        })}
      </div>

      <div className="border-t border-rule px-5 py-4">
        <label htmlFor="overall" className="field-label">Overall comment for the committee</label>
        <p id="overall-help" className="field-help">The committee and the Innovation Unit see this. It is saved when you submit.</p>
        <textarea
          id="overall"
          className="input mt-1"
          aria-describedby="overall-help"
          value={overall}
          disabled={locked}
          maxLength={4000}
          onChange={(e) => setOverall(e.target.value)}
        />

        <div className="mt-4 flex items-baseline justify-between rounded-[6px] bg-raised px-4 py-3">
          <span>
            Weighted total<span className="block text-sm text-muted">out of 100</span>
          </span>
          <b className="font-display text-3xl tabular-nums" aria-live="polite">{scoredCount ? Math.round(total * 10) / 10 : "–"}</b>
        </div>

        <p id="rubric-error" className="field-error mt-3" role="alert" aria-live="polite">{error}</p>

        {!locked && (
          <>
            <button type="button" className="btn btn-primary mt-2" onClick={submit} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit scores"}
            </button>
            <p className="mt-2 text-sm text-muted">Tip: press 1 to 5 to score the criterion you&apos;re on. Submitted scores are locked.</p>
          </>
        )}
      </div>
    </section>
  );
}

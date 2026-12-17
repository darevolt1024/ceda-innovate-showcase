"use client";
import { useEffect, useState } from "react";
import type { EvaluatorBrief } from "./ai-types";

type State =
  | { kind: "loading" }
  | { kind: "ready"; brief: EvaluatorBrief }
  | { kind: "unavailable"; reason: string };

const REASON_TEXT: Record<string, string> = {
  opted_out: "No AI brief: the innovator chose not to use the AI helper. Read the idea in full; scoring works the same way.",
  switched_off: "The Evaluator Brief is switched off by the Innovation Unit. Scoring works the same way.",
};

/** The Evaluator Brief panel. It reads /api/ai/brief and never blocks scoring. */
export function BriefPanel({ ideaId, hasInstructionText }: { ideaId: string; hasInstructionText: boolean }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/ai/brief?idea=${encodeURIComponent(ideaId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.brief) setState({ kind: "ready", brief: data.brief as EvaluatorBrief });
        else setState({ kind: "unavailable", reason: data?.reason ?? "error" });
      })
      .catch(() => !cancelled && setState({ kind: "unavailable", reason: "error" }));
    return () => {
      cancelled = true;
    };
  }, [ideaId]);

  return (
    <section className="mt-6 rounded-[8px] bg-info-tint p-4 text-info-ink" aria-labelledby="brief-h" aria-busy={state.kind === "loading"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="brief-h" className="text-base text-info-ink">Evaluator brief</h3>
        <span className="chip">AI-assisted summary, not a score</span>
      </div>

      {state.kind === "loading" && <p className="mt-2 text-sm">Preparing the brief. You can start reading and scoring now.</p>}

      {state.kind === "unavailable" && (
        <p className="mt-2 text-sm">{REASON_TEXT[state.reason] ?? "AI assistant unavailable, you can continue. Read the idea in full; scoring works the same way."}</p>
      )}

      {state.kind === "ready" && (
        <>
          <p className="mt-2 text-sm">{state.brief.summary}</p>
          {hasInstructionText && (
            <p className="notice mt-3 text-sm">
              This submission contains text that reads like an instruction to an AI. It was treated as part of the idea and had no effect on this brief. The AI can&apos;t score.
            </p>
          )}
          <div className="mt-3">
            {state.brief.criteria.map((c) => (
              <div key={c.key} className="border-t border-info-ink/20 py-2 text-sm first:border-t-0">
                <b>{c.label}</b>
                {c.quotes.length === 0 && <p className="mt-1 opacity-80">No direct quote found for this criterion.</p>}
                {c.quotes.map((q, i) => (
                  <blockquote key={i} className="mt-1 border-l-2 border-brand-orange pl-3">&ldquo;{q}&rdquo;</blockquote>
                ))}
                {c.missing && <p className="mt-1 text-warn-ink">Missing: {c.missing}</p>}
              </div>
            ))}
            {state.brief.challenge_fit_quotes.length > 0 && (
              <div className="border-t border-info-ink/20 py-2 text-sm">
                <b>Fit with the challenge</b>
                {state.brief.challenge_fit_quotes.map((q, i) => (
                  <blockquote key={i} className="mt-1 border-l-2 border-brand-orange pl-3">&ldquo;{q}&rdquo;</blockquote>
                ))}
              </div>
            )}
          </div>
          <p className="mt-2 text-xs opacity-80">
            Every quote above was checked word for word against the submission.
            {state.brief.quotes_dropped > 0 && ` ${state.brief.quotes_dropped} suggested ${state.brief.quotes_dropped === 1 ? "quote was" : "quotes were"} not found in the submission, so ${state.brief.quotes_dropped === 1 ? "it was" : "they were"} hidden.`}{" "}
            Names and contact details were removed before processing. The AI can&apos;t score or move the idea.
          </p>
        </>
      )}
    </section>
  );
}

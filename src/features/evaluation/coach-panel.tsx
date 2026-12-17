"use client";
import { useState } from "react";
import type { CoachResult } from "./ai-types";

/**
 * "Check my idea": the Submission Coach. Drop it into the wizard with <CoachPanel ideaId={id} />.
 * Save the draft before checking: the coach reads the saved idea, never the unsaved form.
 * It never rewrites the idea.
 */
type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; coach: CoachResult; labels: Record<string, string> }
  | { kind: "unavailable"; reason: string };

const STRENGTH: Record<CoachResult["criteria"][number]["strength"], { text: string; cls: string }> = {
  weak: { text: "Needs more", cls: "chip chip-warn" },
  ok: { text: "Getting there", cls: "chip chip-info" },
  strong: { text: "Strong", cls: "chip chip-pos" },
};

export function CoachPanel({ ideaId, beforeCheck }: { ideaId: string; beforeCheck?: () => Promise<void> }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function check() {
    setState({ kind: "loading" });
    try {
      // Save the latest typing first so the coach reads the current draft.
      if (beforeCheck) await beforeCheck();
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ideaId }),
      });
      const data = await res.json();
      if (data?.coach) setState({ kind: "ready", coach: data.coach, labels: data.criteriaLabels ?? {} });
      else setState({ kind: "unavailable", reason: data?.reason ?? data?.error ?? "error" });
    } catch {
      setState({ kind: "unavailable", reason: "error" });
    }
  }

  return (
    <section className="card p-4" aria-labelledby="coach-h" aria-busy={state.kind === "loading"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="coach-h" className="text-base">Check my idea</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={check} disabled={state.kind === "loading"}>
          {state.kind === "loading" ? "Checking…" : state.kind === "ready" ? "Check again" : "Check my idea"}
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">
        Saves you a round of questions: see what&apos;s missing and what a CEDA officer would ask. It reads your saved draft and never changes it.
      </p>

      <div aria-live="polite">
        {state.kind === "unavailable" && (
          <p className="notice notice-info mt-3 text-sm">
            {state.reason === "opted_out"
              ? "You chose not to use the AI helper for this idea, so the check is off. You can continue."
              : "AI assistant unavailable, you can continue."}
          </p>
        )}

        {state.kind === "ready" && (
          <div className="mt-3 grid gap-4 text-sm">
            <div>
              <h3 className="text-sm font-semibold">Still missing</h3>
              {state.coach.completeness.length === 0 ? (
                <p className="mt-1 text-muted">Nothing obvious. Every required question has an answer.</p>
              ) : (
                <ul className="mt-1 list-disc pl-5">
                  {state.coach.completeness.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold">How each criterion looks</h3>
              <ul className="mt-1 divide-y divide-rule">
                {state.coach.criteria.map((c) => (
                  <li key={c.key} className="py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{state.labels[c.key] ?? c.key}</span>
                      <span className={STRENGTH[c.strength].cls}>{STRENGTH[c.strength].text}</span>
                    </div>
                    {c.tip && <p className="mt-1 text-muted">{c.tip}</p>}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Questions a CEDA officer may ask</h3>
              <ul className="mt-1 list-disc pl-5">
                {state.coach.questions.map((q, i) => <li key={i}>{q}</li>)}
              </ul>
            </div>

            <div className="rounded-[6px] bg-raised p-3">
              <span className="text-muted">A CEDA route that might fit</span>
              <b className="block">{state.coach.route_suggestion.label}</b>
              <span className="text-muted">{state.coach.route_suggestion.note}. It is not a funding decision.</span>
            </div>
            <p className="text-xs text-muted">AI-assisted. Names and contact details were removed before checking.</p>
          </div>
        )}
      </div>
    </section>
  );
}

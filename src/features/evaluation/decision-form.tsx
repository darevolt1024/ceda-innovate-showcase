"use client";
import { useActionState, useState } from "react";
import { recordDecision, type ActionResult } from "./actions";

export type DeclineReason = { code: string; label: string; suggested_next_step: string; needs_public_source: boolean };

const OPTIONS = [
  { value: "approve", title: "Approve", help: "Moves to Approved. Then you confirm the CEDA next step." },
  { value: "more_info", title: "Ask for more information", help: "Goes back to the innovator with your question. Scores are kept." },
  { value: "decline", title: "Decline", help: "Closes the idea. The innovator sees your reasons and can ask for a review within 30 days." },
] as const;

/** The committee's decision. The database function record_decision() enforces every rule again. */
export function DecisionForm({ ideaId, reasons, loopsLeft }: { ideaId: string; reasons: DeclineReason[]; loopsLeft: number }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(recordDecision, null);
  const [outcome, setOutcome] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const needsSource = reasons.some((r) => r.needs_public_source && picked.includes(r.code));
  const suggested = reasons.filter((r) => picked.includes(r.code)).map((r) => r.suggested_next_step).join(" ");
  const error = state && !state.ok ? state.error : "";

  if (state?.ok) {
    return <p className="notice notice-pos" role="status">{state.message}</p>;
  }

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="ideaId" value={ideaId} />
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">What does the committee decide?</legend>
        {OPTIONS.map((o) => {
          const disabled = o.value === "more_info" && loopsLeft <= 0;
          return (
            <label
              key={o.value}
              className={`flex gap-3 rounded-[6px] border border-control p-3 has-[:checked]:border-text has-[:checked]:bg-raised ${disabled ? "opacity-55" : "cursor-pointer"}`}
            >
              <input type="radio" name="outcome" value={o.value} className="mt-1 accent-primary" disabled={disabled} onChange={() => setOutcome(o.value)} />
              <span>
                <span className="font-semibold">{o.title}</span>
                <span className="block text-sm text-muted">
                  {disabled ? "Both feedback rounds have been used. Approve or decline." : o.help}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      {outcome === "decline" && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-semibold">Reasons the innovator will see <span className="text-sm font-normal text-muted">(choose at least one)</span></legend>
          {reasons.map((r) => (
            <label key={r.code} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
              <input
                type="checkbox"
                name="reasons"
                value={r.code}
                className="mt-1 accent-primary"
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.code] : p.filter((c) => c !== r.code)))}
              />
              <span>{r.label}</span>
            </label>
          ))}
          {needsSource && (
            <div className="mt-1">
              <label htmlFor="publicSource" className="field-label">Public source (required)</label>
              <p id="src-help" className="field-help">A website, a business registry entry or a market visit.</p>
              <input id="publicSource" name="publicSource" className="input mt-1" aria-describedby="src-help src-warn" required />
              <p id="src-warn" className="notice mt-2 text-sm">Never refer to other submissions on this platform, in reasons or notes. Only public evidence counts.</p>
            </div>
          )}
          <div>
            <label htmlFor="nextStep" className="field-label">Suggested next step (optional)</label>
            <p id="next-help" className="field-help">
              {suggested ? `If you leave this empty, the innovator sees: "${suggested}"` : "If you leave this empty, the standard next step for each reason is shown."}
            </p>
            <input id="nextStep" name="nextStep" className="input mt-1" aria-describedby="next-help" maxLength={500} />
          </div>
        </fieldset>
      )}

      {outcome && (
        <div>
          <label htmlFor="rationale" className="field-label">
            {outcome === "more_info" ? "Your question to the innovator" : "Note to the innovator"} (required)
          </label>
          <p id="rat-help" className="field-help">The innovator sees this. Explain in plain words, at least 10 characters.</p>
          <textarea
            id="rationale"
            name="rationale"
            className="input mt-1"
            aria-describedby="rat-help decision-error"
            minLength={10}
            maxLength={4000}
            required
            aria-invalid={error ? true : undefined}
          />
        </div>
      )}

      <p id="decision-error" className="field-error" role="alert" aria-live="polite">{error}</p>
      <div>
        <button type="submit" className="btn btn-primary" disabled={!outcome || pending}>{pending ? "Recording…" : "Record decision"}</button>
        <p className="mt-2 text-sm text-muted">Decisions are recorded with your name in the audit trail. You can&apos;t change evaluators&apos; scores.</p>
      </div>
    </form>
  );
}

"use client";
import { useActionState, useState } from "react";
import { declareCoi, type ActionResult } from "./actions";

/** Before reading: the evaluator declares whether they have a conflict of interest. */
export function CoiForm({ ideaId }: { ideaId: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(declareCoi, null);
  const [choice, setChoice] = useState<"" | "none" | "conflict">("");

  return (
    <form action={action} className="card max-w-2xl p-5">
      <input type="hidden" name="ideaId" value={ideaId} />
      <h2 className="text-lg">Before you read: declare any conflict of interest</h2>
      <p className="mt-2 text-sm text-muted">
        You&apos;ll see the idea without the innovator&apos;s name. If you know the person, manage them, or would gain from the decision, declare it.
      </p>

      <fieldset className="mt-4 grid gap-3">
        <legend className="sr-only">Conflict of interest</legend>
        <label className="flex cursor-pointer gap-3 rounded-[6px] border border-control p-3 has-[:checked]:border-text has-[:checked]:bg-raised">
          <input type="radio" name="coi" value="none" className="mt-1 accent-primary" onChange={() => setChoice("none")} />
          <span>
            <span className="font-semibold">I have no conflict of interest</span>
            <span className="block text-sm text-muted">I don&apos;t know the innovator and won&apos;t gain from the outcome.</span>
          </span>
        </label>
        <label className="flex cursor-pointer gap-3 rounded-[6px] border border-control p-3 has-[:checked]:border-text has-[:checked]:bg-raised">
          <input type="radio" name="coi" value="conflict" className="mt-1 accent-primary" onChange={() => setChoice("conflict")} />
          <span>
            <span className="font-semibold">I have a conflict</span>
            <span className="block text-sm text-muted">You won&apos;t see the idea. The Innovation Unit will assign someone else.</span>
          </span>
        </label>
      </fieldset>

      {choice === "conflict" && (
        <div className="mt-4">
          <label htmlFor="coi-note" className="field-label">What is the conflict?</label>
          <p id="coi-note-help" className="field-help">Only the Innovation Unit sees this. For example: &quot;I am the applicant&apos;s line manager.&quot;</p>
          <textarea id="coi-note" name="note" className="input mt-1" aria-describedby="coi-note-help" required maxLength={500} />
        </div>
      )}

      <p className="field-error mt-3" role="alert" aria-live="polite">{state && !state.ok ? state.error : ""}</p>
      <button type="submit" className="btn btn-primary mt-2" disabled={!choice || pending}>
        {pending ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}

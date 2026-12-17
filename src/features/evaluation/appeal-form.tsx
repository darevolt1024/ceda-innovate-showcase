"use client";
import { useActionState } from "react";
import { decideAppeal, type ActionResult } from "./actions";

const OUTCOMES = [
  { value: "upheld", title: "Uphold the decline", help: "The decision stands. The idea stays closed." },
  { value: "overturned", title: "Overturn it", help: "The idea goes back to the committee for a new decision." },
  { value: "re_evaluate", title: "Send back for re-evaluation", help: "The idea goes back to evaluation and is scored again." },
];

export function AppealForm({ appealId }: { appealId: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(decideAppeal, null);
  if (state?.ok) return <p className="notice notice-pos" role="status">{state.message}</p>;
  const error = state && !state.ok ? state.error : "";

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="appealId" value={appealId} />
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Your outcome</legend>
        {OUTCOMES.map((o) => (
          <label key={o.value} className="flex cursor-pointer gap-3 rounded-[6px] border border-control p-3 has-[:checked]:border-text has-[:checked]:bg-raised">
            <input type="radio" name="outcome" value={o.value} className="mt-1 accent-primary" required />
            <span>
              <span className="font-semibold">{o.title}</span>
              <span className="block text-sm text-muted">{o.help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="reason" className="field-label">Reason (required)</label>
        <p id="reason-help" className="field-help">The innovator sees this. Explain in plain words, at least 10 characters.</p>
        <textarea id="reason" name="reason" className="input mt-1" aria-describedby="reason-help" minLength={10} maxLength={4000} required aria-invalid={error ? true : undefined} />
      </div>
      <p className="field-error" role="alert" aria-live="polite">{error}</p>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Recording…" : "Record outcome"}</button>
      </div>
    </form>
  );
}

"use client";
import { useActionState, useState } from "react";
import { confirmPathway, type ActionResult } from "./actions";

export type RouteOption = { key: string; label: string; description?: string };

/**
 * Confirm (or change) the rules-based recommendation. A change needs a reason;
 * both the recommendation and the confirmed route are stored, so overrides can be counted.
 */
export function PathwayForm({
  ideaId,
  recommended,
  recommendedAdded,
  routes,
}: {
  ideaId: string;
  recommended: string;
  recommendedAdded: string[];
  routes: RouteOption[];
}) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(confirmPathway, null);
  const [route, setRoute] = useState(recommended);
  const [added, setAdded] = useState<string[]>(recommendedAdded);

  const sameAdded = added.length === recommendedAdded.length && added.every((k) => recommendedAdded.includes(k));
  const changed = route !== recommended || !sameAdded;
  const error = state && !state.ok ? state.error : "";

  if (state?.ok) return <p className="notice notice-pos" role="status">{state.message}</p>;

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="ideaId" value={ideaId} />
      <div>
        <label htmlFor="route" className="field-label">Main route</label>
        <select id="route" name="route" className="input" value={route} onChange={(e) => {
          setRoute(e.target.value);
          setAdded((a) => a.filter((k) => k !== e.target.value));
        }}>
          {routes.map((r) => (
            <option key={r.key} value={r.key}>{r.label}{r.key === recommended ? " (recommended)" : ""}</option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="field-label">Added routes (up to two)</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {routes.filter((r) => r.key !== route).map((r) => {
            const checked = added.includes(r.key);
            return (
              <label key={r.key} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
                <input
                  type="checkbox"
                  name="added"
                  value={r.key}
                  checked={checked}
                  disabled={!checked && added.length >= 2}
                  className="mt-1 accent-primary"
                  onChange={(e) => setAdded((a) => (e.target.checked ? [...a, r.key] : a.filter((k) => k !== r.key)))}
                />
                <span>
                  {r.label}
                  {recommendedAdded.includes(r.key) && <span className="chip chip-pos ml-2">Recommended</span>}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {changed && (
        <div>
          <label htmlFor="reason" className="field-label">Why are you changing the recommendation? (required)</label>
          <p id="reason-help" className="field-help">Stored with the decision so CEDA can see how often the rules are overridden. The innovator does not see it.</p>
          <textarea id="reason" name="reason" className="input mt-1" aria-describedby="reason-help" required minLength={5} maxLength={2000} />
        </div>
      )}

      <p className="notice notice-info text-sm">
        This is a next step, never a loan approval. Final eligibility is decided through CEDA&apos;s normal application process.
      </p>
      <p className="field-error" role="alert" aria-live="polite">{error}</p>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Confirming…" : changed ? "Confirm changed next step" : "Confirm recommended next step"}</button>
      </div>
    </form>
  );
}

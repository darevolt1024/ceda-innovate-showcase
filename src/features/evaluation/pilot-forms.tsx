"use client";
import { useActionState, useEffect, useRef } from "react";
import { addMilestone, startPilot, type ActionResult } from "./actions";

/** Process owner picks a pilot branch, start date and baseline (start_pilot RPC). */
export function PilotForm({ ideaId, branches, today }: { ideaId: string; branches: { id: string; name: string; is_sample: boolean }[]; today: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(startPilot, null);
  if (state?.ok) return <p className="notice notice-pos" role="status">{state.message}</p>;
  const error = state && !state.ok ? state.error : "";
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="ideaId" value={ideaId} />
      <div>
        <label htmlFor="branch" className="field-label">Pilot branch</label>
        <select id="branch" name="branch" className="input" required defaultValue="">
          <option value="" disabled>Choose a branch</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="start" className="field-label">Start date</label>
        <input id="start" name="start" type="date" className="input" min={today} defaultValue={today} required />
      </div>
      <div>
        <label htmlFor="baseline" className="field-label">Baseline</label>
        <p id="baseline-help" className="field-help">How the process performs today, for example &quot;9 days from first visit to first answer&quot;.</p>
        <textarea id="baseline" name="baseline" className="input mt-1" aria-describedby="baseline-help" required minLength={5} maxLength={1000} />
      </div>
      <p className="field-error" role="alert" aria-live="polite">{error}</p>
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Starting…" : "Start the pilot"}</button></div>
    </form>
  );
}

/** Record an impact milestone against a staff-track KPI. */
export function MilestoneForm({ ideaId, kpis, today }: { ideaId: string; kpis: { key: string; label: string; unit: string }[]; today: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(addMilestone, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="grid gap-4">
      <input type="hidden" name="ideaId" value={ideaId} />
      <div>
        <label htmlFor="kpi" className="field-label">What are you measuring?</label>
        <select id="kpi" name="kpi" className="input" required defaultValue="">
          <option value="" disabled>Choose a measure</option>
          {kpis.map((k) => <option key={k.key} value={k.key}>{k.label} ({k.unit})</option>)}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="m-baseline" className="field-label">Baseline</label>
          <input id="m-baseline" name="baseline" inputMode="decimal" className="input" />
        </div>
        <div>
          <label htmlFor="m-target" className="field-label">Target</label>
          <input id="m-target" name="target" inputMode="decimal" className="input" />
        </div>
        <div>
          <label htmlFor="m-actual" className="field-label">Actual</label>
          <input id="m-actual" name="actual" inputMode="decimal" className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="asOf" className="field-label">Figures as of</label>
        <input id="asOf" name="asOf" type="date" className="input" max={today} defaultValue={today} required />
      </div>
      <div>
        <label htmlFor="m-note" className="field-label">Note (optional)</label>
        <textarea id="m-note" name="note" className="input" maxLength={1000} style={{ minHeight: "4rem" }} />
      </div>
      <p className={state?.ok ? "text-sm text-positive" : "field-error"} role="status" aria-live="polite">{state ? (state.ok ? state.message : state.error) : ""}</p>
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Record milestone"}</button></div>
    </form>
  );
}

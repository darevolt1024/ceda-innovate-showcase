"use client";
import type { ActionState } from "./form-state";
import { useFormAction } from "./use-action";
import { FormMessage } from "./form-message";
import { toggleAiFlag, setBooleanSetting, saveBusinessHours, addHoliday, setHolidayConfirmed, removeHoliday } from "./settings-actions";
import { changeRole, saveStaffDetails } from "./user-actions";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** A single button that runs a server action and shows the result next to it. */
function ActionButton({ action, label, className = "btn btn-secondary btn-sm", srLabel, hidden = {} }: {
  action: Action; label: string; className?: string; srLabel?: string; hidden?: Record<string, string>;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} className="inline-block">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className={className} disabled={pending}>
        {pending ? "Working…" : label}{srLabel && <span className="sr-only"> {srLabel}</span>}
      </button>
      <div aria-live="polite" role="status" className="text-sm">
        {state.message && <span className={state.ok ? "text-positive" : "text-negative"}>{state.message}</span>}
      </div>
    </form>
  );
}

/** On/off switch for a yes/no setting or AI feature. */
export function ToggleRow({ kind, settingKey, label, description, enabled }: {
  kind: "ai" | "setting"; settingKey: string; label: string; description: string; enabled: boolean;
}) {
  const action = kind === "ai" ? toggleAiFlag.bind(null, settingKey) : setBooleanSetting.bind(null, settingKey);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule py-4 last:border-0">
      <div className="max-w-xl">
        <p className="font-semibold">{label} <span className={enabled ? "chip chip-pos ml-1" : "chip ml-1"}>{enabled ? "On" : "Off"}</span></p>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <ActionButton action={action} label={enabled ? "Turn off" : "Turn on"} srLabel={label} hidden={{ value: String(!enabled) }} />
    </div>
  );
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function HoursForm({ hours }: { hours: { dow: number; opens: string | null; closes: string | null }[] }) {
  const { state, onSubmit, pending } = useFormAction(saveBusinessHours);
  const byDow = new Map(hours.map((h) => [h.dow, h]));
  // Show Monday first, Sunday last.
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="grid gap-3">
        {order.map((dow) => {
          const h = byDow.get(dow);
          const err = state.fieldErrors?.[`d${dow}`];
          return (
            <fieldset key={dow} className="grid grid-cols-2 items-end gap-3 border-b border-rule pb-3 sm:grid-cols-[8rem_1fr_1fr_auto]"
              aria-describedby={err ? `hours-err-${dow}` : undefined}>
              <legend className="col-span-2 font-semibold sm:col-span-1 sm:float-left sm:pt-3">{DAYS[dow]}</legend>
              <div>
                <label htmlFor={`opens-${dow}`} className="field-label">Opens</label>
                <input id={`opens-${dow}`} name={`opens-${dow}`} type="time" className="input" defaultValue={h?.opens?.slice(0, 5) ?? ""} aria-invalid={err ? true : undefined} />
              </div>
              <div>
                <label htmlFor={`closes-${dow}`} className="field-label">Closes</label>
                <input id={`closes-${dow}`} name={`closes-${dow}`} type="time" className="input" defaultValue={h?.closes?.slice(0, 5) ?? ""} aria-invalid={err ? true : undefined} />
              </div>
              <label htmlFor={`closed-${dow}`} className="col-span-2 flex min-h-11 items-center gap-2 sm:col-span-1">
                <input id={`closed-${dow}`} name={`closed-${dow}`} type="checkbox" defaultChecked={!h?.opens} className="h-5 w-5 accent-[var(--primary)]" />
                Closed
              </label>
              {err && <p id={`hours-err-${dow}`} className="field-error col-span-full">{err}</p>}
            </fieldset>
          );
        })}
      </div>
      <button type="submit" className="btn btn-primary mt-4" disabled={pending}>{pending ? "Saving…" : "Save chat hours"}</button>
      <FormMessage state={state} />
    </form>
  );
}

export function AddHolidayForm() {
  const { state, onSubmit, pending } = useFormAction(addHoliday);
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3 sm:grid-cols-[10rem_1fr_auto_auto] sm:items-end">
      <div>
        <label htmlFor="hol-day" className="field-label">Date</label>
        <input id="hol-day" name="day" type="date" className="input" aria-invalid={e.day ? true : undefined} aria-describedby={e.day ? "hol-day-err" : undefined} />
        {e.day && <p id="hol-day-err" className="field-error">{e.day}</p>}
      </div>
      <div>
        <label htmlFor="hol-name" className="field-label">Name</label>
        <input id="hol-name" name="name" className="input" aria-invalid={e.name ? true : undefined} aria-describedby={e.name ? "hol-name-err" : undefined} />
        {e.name && <p id="hol-name-err" className="field-error">{e.name}</p>}
      </div>
      <label htmlFor="hol-conf" className="flex min-h-11 items-center gap-2">
        <input id="hol-conf" name="confirmed" type="checkbox" className="h-5 w-5 accent-[var(--primary)]" /> Confirmed in the Gazette
      </label>
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Adding…" : "Add holiday"}</button>
      <div className="sm:col-span-4"><FormMessage state={state} /></div>
    </form>
  );
}

export function HolidayActions({ day, name, confirmed }: { day: string; name: string; confirmed: boolean }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <ActionButton action={setHolidayConfirmed.bind(null, day)} label={confirmed ? "Mark unconfirmed" : "Mark confirmed"} srLabel={name} hidden={{ value: String(!confirmed) }} />
      <ActionButton action={removeHoliday.bind(null, day)} label="Remove" srLabel={name} className="btn btn-ghost btn-sm" />
    </div>
  );
}

export function RoleButton({ userId, role, label, has }: { userId: string; role: string; label: string; has: boolean }) {
  return <ActionButton action={changeRole.bind(null, userId)} label={has ? "Remove" : "Grant"} srLabel={label}
    className={has ? "btn btn-ghost btn-sm" : "btn btn-secondary btn-sm"} hidden={{ role, op: has ? "revoke" : "grant" }} />;
}

export function StaffForm({ userId, isStaff, verified, departmentId, branchId, departments, branches }: {
  userId: string; isStaff: boolean; verified: boolean; departmentId: string | null; branchId: string | null;
  departments: { id: string; name: string }[]; branches: { id: string; name: string }[];
}) {
  const { state, onSubmit, pending } = useFormAction(saveStaffDetails.bind(null, userId));
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <label htmlFor="st-staff" className="flex min-h-11 items-center gap-3 font-semibold">
        <input id="st-staff" name="is_staff" type="checkbox" defaultChecked={isStaff} className="h-5 w-5 accent-[var(--primary)]" /> CEDA staff member
      </label>
      <div>
        <label htmlFor="st-ver" className="flex min-h-11 items-center gap-3 font-semibold">
          <input id="st-ver" name="verified" type="checkbox" defaultChecked={verified} className="h-5 w-5 accent-[var(--primary)]" aria-describedby="st-ver-help" /> Staff account verified
        </label>
        <p id="st-ver-help" className="field-help">Verified staff can submit on the Improve CEDA track. Check against the HR list first.</p>
      </div>
      <div>
        <label htmlFor="st-dept" className="field-label">Department</label>
        <select id="st-dept" name="department_id" className="input" defaultValue={departmentId ?? ""}>
          <option value="">None</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="st-branch" className="field-label">Branch</label>
        <select id="st-branch" name="branch_id" className="input" defaultValue={branchId ?? ""}>
          <option value="">None</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save staff details"}</button></div>
      <FormMessage state={state} />
    </form>
  );
}

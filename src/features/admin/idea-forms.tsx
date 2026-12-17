"use client";
import { moveIdea, assignEvaluator, setDepartment } from "./idea-actions";
import { useFormAction } from "./use-action";
import { FormMessage } from "./form-message";

/** Allowed next moves as buttons, with one shared note. Keyboard-friendly alternative to drag and drop. */
export function MoveForm({ ideaId, moves }: { ideaId: string; moves: { to: string; label: string }[] }) {
  const { state, onSubmit, pending } = useFormAction(moveIdea.bind(null, ideaId));
  const err = state.fieldErrors?.note;
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3">
      <div>
        <label htmlFor="move-note" className="field-label">Note for the stage history</label>
        <textarea id="move-note" name="note" rows={3} className="input" aria-invalid={err ? true : undefined}
          aria-describedby={err ? "move-note-err" : "move-note-help"} />
        <p id="move-note-help" className="field-help">The innovator sees the new stage, not this note.</p>
        {err && <p id="move-note-err" className="field-error">{err}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {moves.map((m) => (
          <button key={m.to} type="submit" name="to" value={m.to} className="btn btn-primary" disabled={pending}>
            Move to {m.label}
          </button>
        ))}
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function AssignForm({ ideaId, evaluators }: { ideaId: string; evaluators: { id: string; name: string }[] }) {
  const { state, onSubmit, pending } = useFormAction(assignEvaluator.bind(null, ideaId));
  const err = state.fieldErrors?.evaluator;
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3">
      <div>
        <label htmlFor="assign-ev" className="field-label">Evaluator</label>
        <select id="assign-ev" name="evaluator" className="input" defaultValue="" aria-invalid={err ? true : undefined}
          aria-describedby={err ? "assign-ev-err" : "assign-ev-help"}>
          <option value="">Choose an evaluator…</option>
          {evaluators.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <p id="assign-ev-help" className="field-help">The innovator and any assisting officer are left out of this list.</p>
        {err && <p id="assign-ev-err" className="field-error">{err}</p>}
      </div>
      <div><button type="submit" className="btn btn-secondary" disabled={pending}>{pending ? "Assigning…" : "Assign evaluator"}</button></div>
      <FormMessage state={state} />
    </form>
  );
}

export function DepartmentForm({ ideaId, current, departments }: {
  ideaId: string; current: string | null; departments: { id: string; name: string }[];
}) {
  const { state, onSubmit, pending } = useFormAction(setDepartment.bind(null, ideaId));
  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <div>
        <label htmlFor="dept" className="field-label">Owning department</label>
        <select id="dept" name="department" className="input" defaultValue={current ?? ""}>
          <option value="">Not tagged yet</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <p className="field-help">That department&apos;s process owner can then read the idea (but not score it).</p>
      </div>
      <div><button type="submit" className="btn btn-secondary" disabled={pending}>{pending ? "Saving…" : "Save department"}</button></div>
      <FormMessage state={state} />
    </form>
  );
}

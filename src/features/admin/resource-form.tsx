"use client";
import { useState } from "react";
import { saveResource, deleteResource } from "./resource-actions";
import { useFormAction } from "./use-action";
import { FormMessage } from "./form-message";
import type { Field } from "./resources";

export type FormValues = Record<string, string | boolean>;

/** The edit form for any configuration area. Field definitions come from resources.ts. */
export function ResourceForm({ resourceKey, id, fields, values, singular }: {
  resourceKey: string; id: string | null; fields: Field[]; values: FormValues; singular: string;
}) {
  const { state, onSubmit, pending } = useFormAction(saveResource.bind(null, resourceKey, id));
  const errors = state.fieldErrors ?? {};
  const isNew = id === null;

  return (
    <div className="grid gap-6">
      <form onSubmit={onSubmit} noValidate className="card grid gap-5 p-5 md:p-6">
        {fields.map((f) => {
          const err = errors[f.name];
          const inputId = `f-${f.name}`;
          const describedBy = [f.help ? `${inputId}-help` : "", err ? `${inputId}-err` : ""].filter(Boolean).join(" ") || undefined;
          const locked = f.createOnly && !isNew;
          const common = { id: inputId, name: f.name, "aria-invalid": err ? true : undefined, "aria-describedby": describedBy, disabled: locked };
          const v = values[f.name];

          if (f.kind === "checkbox") {
            return (
              <div key={f.name}>
                <label htmlFor={inputId} className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
                  <input type="checkbox" {...common} defaultChecked={v === true} className="h-5 w-5 accent-[var(--primary)]" />
                  {f.label}
                </label>
                {f.help && <p id={`${inputId}-help`} className="field-help">{f.help}</p>}
                {err && <p id={`${inputId}-err`} className="field-error">{err}</p>}
              </div>
            );
          }
          return (
            <div key={f.name}>
              <label htmlFor={inputId} className="field-label">
                {f.label}
                {f.required && !locked && <span className="ml-2 text-sm font-normal text-muted">Required</span>}
                {locked && <span className="ml-2 text-sm font-normal text-muted">Can&apos;t be changed</span>}
              </label>
              {f.kind === "textarea" || f.kind === "json" ? (
                <textarea {...common} defaultValue={String(v ?? "")} className={`input ${f.kind === "json" ? "mono text-sm" : ""}`}
                  rows={f.name === "body_md" ? 16 : f.kind === "json" ? 5 : 4} spellCheck={f.kind !== "json"} />
              ) : f.kind === "select" ? (
                <select {...common} defaultValue={String(v ?? "")} className="input">
                  <option value="">{f.required ? "Choose…" : "None"}</option>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input {...common} defaultValue={String(v ?? "")} className="input"
                  type={f.kind === "number" ? "number" : f.kind === "datetime" ? "datetime-local" : f.name === "email" ? "email" : "text"}
                  min={f.min} max={f.max} step={f.kind === "number" ? "any" : undefined} />
              )}
              {f.help && <p id={`${inputId}-help`} className="field-help">{f.help}</p>}
              {err && <p id={`${inputId}-err`} className="field-error">{err}</p>}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : isNew ? `Add ${singular}` : "Save changes"}
          </button>
          <p className="text-sm text-muted">Every change is recorded in the audit trail automatically.</p>
        </div>
        <FormMessage state={state} />
      </form>
      {!isNew && <DeleteBox resourceKey={resourceKey} id={id} singular={singular} />}
    </div>
  );
}

function DeleteBox({ resourceKey, id, singular }: { resourceKey: string; id: string; singular: string }) {
  const [confirming, setConfirming] = useState(false);
  const { state, onSubmit, pending } = useFormAction(deleteResource.bind(null, resourceKey, id));
  return (
    <form onSubmit={onSubmit} className="card p-5">
      <h2 className="text-lg">Delete this {singular}</h2>
      <p className="mt-1 text-sm text-muted">If ideas or other records still use it, it can&apos;t be deleted. Mark it inactive instead.</p>
      <div className="mt-3 flex flex-wrap gap-3">
        {!confirming ? (
          <button type="button" className="btn btn-secondary" onClick={() => setConfirming(true)}>Delete…</button>
        ) : (
          <>
            <button type="submit" className="btn btn-danger" disabled={pending}>{pending ? "Deleting…" : `Yes, delete this ${singular}`}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>Keep it</button>
          </>
        )}
      </div>
      <FormMessage state={state} />
    </form>
  );
}

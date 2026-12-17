"use client";
import type { ReactNode } from "react";

/** Label row with a Required / Optional marker, help text and an announced error. */
export function FieldShell(props: {
  id: string;
  label: string;
  required: boolean;
  help?: string | null;
  error?: string;
  children: ReactNode;
  asGroup?: boolean; // radio groups use <fieldset>/<legend> instead of <label>
}) {
  const { id, label, required, help, error, children, asGroup } = props;
  const marker = <span className="ml-2 text-[0.8rem] font-normal text-muted">{required ? "Required" : "Optional"}</span>;
  const helpAndError = (
    <>
      {help && <p id={`${id}-help`} className="field-help mt-0 mb-1.5">{help}</p>}
      {children}
      <p id={`${id}-error`} className="field-error" aria-live="polite">{error ?? ""}</p>
    </>
  );
  if (asGroup) {
    return (
      <fieldset aria-describedby={`${id}-error`}>
        <legend className="field-label">{label}{marker}</legend>
        {helpAndError}
      </fieldset>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}{marker}</label>
      {helpAndError}
    </div>
  );
}

/** aria props every control shares so the help and error are read out with it. */
export function describedBy(id: string, help?: string | boolean | null, error?: string) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [help ? `${id}-help` : "", `${id}-error`].filter(Boolean).join(" "),
  } as const;
}

/** Yes / No as two large radio buttons. */
export function YesNo(props: {
  name: string;
  value: "yes" | "no" | "";
  onChange: (v: "yes" | "no") => void;
  onBlur: () => void;
  invalid?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-3" role="radiogroup" aria-invalid={props.invalid || undefined}>
      {(["yes", "no"] as const).map((v) => (
        <label
          key={v}
          className="flex min-h-11 min-w-24 cursor-pointer items-center gap-2 rounded-[6px] border border-control bg-surface px-4 has-checked:border-primary has-checked:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-primary"
        >
          <input
            type="radio"
            name={props.name}
            value={v}
            checked={props.value === v}
            onChange={() => props.onChange(v)}
            onBlur={props.onBlur}
            className="accent-[var(--primary)]"
          />
          {v === "yes" ? "Yes" : "No"}
        </label>
      ))}
    </div>
  );
}

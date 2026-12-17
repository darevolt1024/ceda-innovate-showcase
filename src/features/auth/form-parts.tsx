"use client";
import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { PASSWORD_RULES } from "./schemas";

/** A labelled input with help text and an announced error. */
export function Field({
  name,
  label,
  error,
  help,
  ...input
}: { name: string; label: string; error?: string; help?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${name}`;
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input id={id} name={name} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {help && (
        <p id={`${id}-help`} className="field-help">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Botswana mobile number with a fixed +267 in front; people type only the 8 digits. */
export function PhoneField({ id = "f-phone", name = "phone", label = "Mobile number", error, help, defaultValue }: {
  id?: string; name?: string; label?: string; error?: string; help?: string; defaultValue?: string;
}) {
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="flex">
        <span className="input !w-auto shrink-0 rounded-r-none border-r-0 bg-raised text-muted" aria-hidden="true">+267</span>
        <input
          id={id} name={name} type="tel" inputMode="tel" autoComplete="tel-national" required placeholder="71 234 567"
          defaultValue={defaultValue?.replace(/^\+267/, "")}
          className="input rounded-l-none" aria-invalid={error ? true : undefined} aria-describedby={describedBy}
        />
      </div>
      {help && <p id={`${id}-help`} className="field-help">{help}</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

/** One input for a 6-digit code. Works with paste and with iOS/Android code autofill. */
export function CodeField({ name = "code", label, error, help }: { name?: string; label: string; error?: string; help?: string }) {
  return (
    <Field
      name={name}
      label={label}
      error={error}
      help={help}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]*"
      maxLength={6}
      placeholder="000000"
      required
      className="input mono max-w-[12rem] text-center text-[1.4rem] tracking-[0.35em]"
    />
  );
}

/**
 * New-password input with the rules listed underneath, ticking off as the person types.
 * Uncontrolled on purpose: after a failed submit React resets the form, and a password
 * should not survive that.
 */
export function NewPasswordField({ name = "password", label = "Password", error }: { name?: string; label?: string; error?: string }) {
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const id = `f-${name}`;
  // Clear the rule ticks when the form is reset.
  useEffect(() => {
    const form = ref.current?.form;
    const clear = () => setValue("");
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          ref={ref}
          id={id}
          name={name}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          className="input"
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-rules${error ? ` ${id}-error` : ""}`}
        />
        <button type="button" className="btn btn-secondary shrink-0" onClick={() => setShow((s) => !s)} aria-pressed={show}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
      <ul id={`${id}-rules`} className="mt-2 grid gap-1 text-sm">
        {PASSWORD_RULES.map((rule) => {
          const met = "advice" in rule ? null : rule.test(value);
          return (
            <li key={rule.id} className={met ? "text-positive" : "text-muted"}>
              <span aria-hidden="true" className="mono mr-1.5 inline-block w-3">
                {met === null ? "·" : met ? "✓" : "–"}
              </span>
              {rule.label}
              {met !== null && <span className="sr-only">{met ? " (met)" : " (not yet)"}</span>}
            </li>
          );
        })}
      </ul>
      <p className="field-help">We also check new passwords against lists of leaked passwords.</p>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Form-level message, read out by screen readers when it changes. */
export function FormMessage({ message, tone = "neg" }: { message?: string; tone?: "neg" | "pos" | "info" }) {
  return (
    <div aria-live="polite" role="status">
      {message && <p className={`notice notice-${tone}`}>{message}</p>}
    </div>
  );
}

export function SubmitButton({ pending, children, pendingText }: { pending: boolean; children: string; pendingText: string }) {
  return (
    <button type="submit" className="btn btn-primary w-full" disabled={pending} aria-disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}

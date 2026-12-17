"use client";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { resendCode, resendInvite, startAssisted, submitAssisted, verifyCode, type ActionResult } from "./actions";

/**
 * Client forms for the branch desk. Each one calls a server action inside a transition
 * (no automatic form reset, so typed values survive an error) and announces the result.
 */

function useRun() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult>({});
  const run = (fn: () => Promise<ActionResult | void>) =>
    start(async () => {
      const r = await fn();
      setResult(r ?? {});
    });
  return { pending, result, run };
}

function Result({ result }: { result: ActionResult }) {
  return (
    <div aria-live="polite">
      {result.error && <p className="notice notice-neg" role="alert">{result.error}</p>}
      {result.ok && <p className="notice notice-pos">{result.ok}</p>}
    </div>
  );
}

function Label({ htmlFor, children, optional }: { htmlFor: string; children: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="field-label">
      {children}
      <span className="ml-2 text-[0.8rem] font-normal text-muted">{optional ? "Optional" : "Required"}</span>
    </label>
  );
}

/* ---------------------------------------------------------------------------------- */

export const CONSENT_TEXT = [
  "CEDA may store your idea and your contact details so it can review the idea.",
  "This CEDA officer is submitting the idea on your behalf. The idea and its receipt belong to you, not to the officer.",
  "You can withdraw your consent at any time by contacting CEDA.",
];

export function CitizenForm({
  ideaId,
  branches,
  defaultBranch,
}: {
  ideaId?: string;
  branches: { id: string; name: string }[];
  defaultBranch: string | null;
}) {
  const { pending, result, run } = useRun();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    run(() => startAssisted(fd));
  }

  return (
    <form onSubmit={onSubmit} className="card grid gap-5 p-5" noValidate>
      {ideaId && <input type="hidden" name="idea_id" value={ideaId} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="citizen_name">Citizen&apos;s full name</Label>
          <input id="citizen_name" name="citizen_name" className="input" required maxLength={120} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="citizen_email">Citizen&apos;s email</Label>
          <input id="citizen_email" name="citizen_email" type="email" className="input" required autoComplete="off" aria-describedby="citizen_email-help" />
          <p id="citizen_email-help" className="field-help">We send the consent code and, later, the invite to claim the idea here.</p>
        </div>
      </div>
      <div className="sm:max-w-sm">
        <Label htmlFor="branch_id">Branch</Label>
        <select id="branch_id" name="branch_id" className="input" defaultValue={defaultBranch ?? ""} required aria-describedby="branch_id-help">
          <option value="" disabled>Choose a branch</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <p id="branch_id-help" className="field-help">Branch names marked sample are to be confirmed with CEDA.</p>
      </div>

      <fieldset className="grid gap-3 rounded-[6px] border border-border p-4">
        <legend className="px-1 font-semibold">Consent (version assisted-v1)</legend>
        <p className="text-[0.9rem] text-muted">Read this to the citizen before you go on.</p>
        <ul className="list-disc space-y-1 pl-5">
          {CONSENT_TEXT.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input type="checkbox" name="consent_read" className="mt-1 h-5 w-5 accent-[var(--primary)]" required />
          <span>I read the consent text to the citizen and they agree. They will confirm it with the code we email them.</span>
        </label>
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input type="checkbox" name="ai_consent" className="mt-1 h-5 w-5 accent-[var(--primary)]" />
          <span>
            The citizen also agrees that CEDA may use its AI assistant to prepare a summary for evaluators.
            <span className="block text-[0.85rem] text-muted">Optional. Names and contact details are removed first. AI never scores ideas.</span>
          </span>
        </label>
      </fieldset>

      <Result result={result} />
      <button type="submit" className="btn btn-primary justify-self-start" disabled={pending}>
        {pending ? "Sending the code" : "Email the citizen a consent code"}
      </button>
    </form>
  );
}

/* ---------------------------------------------------------------------------------- */

export function CodeForm({ ideaId, email }: { ideaId: string; email: string }) {
  const verify = useRun();
  const resend = useRun();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    verify.run(() => verifyCode(ideaId, fd));
  }

  return (
    <div className="card grid gap-5 p-5">
      <p>
        We&apos;ve emailed a 6-digit code to <b>{email}</b>. Ask the citizen to read it out to you. It expires in 15 minutes.
      </p>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <div className="max-w-xs">
          <label htmlFor="code" className="field-label">Code from the citizen&apos;s email</label>
          <input
            id="code"
            name="code"
            className="input mono text-xl tracking-[0.3em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern="[0-9]{6}"
            aria-invalid={verify.result.error ? true : undefined}
          />
        </div>
        <Result result={verify.result} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={verify.pending}>
            {verify.pending ? "Checking" : "Confirm consent"}
          </button>
          <button type="button" className="btn btn-secondary" disabled={resend.pending} onClick={() => resend.run(() => resendCode(ideaId))}>
            {resend.pending ? "Sending" : "Send a new code"}
          </button>
        </div>
      </form>
      <Result result={resend.result} />
    </div>
  );
}

/* ---------------------------------------------------------------------------------- */

export type Field = { key: string; label: string; help: string | null; kind: string; options: string[]; required: boolean };

function AnswerInput({ f, error }: { f: Field; error?: string }) {
  const id = `a_${f.key}`;
  const errId = error ? `${id}-error` : undefined;
  const help = [f.help ? `${id}-help` : null, errId].filter(Boolean).join(" ") || undefined;
  const invalid = error ? true : undefined;
  let control: ReactNode;
  if (f.kind === "textarea") control = <textarea id={id} name={id} className="input min-h-28" aria-describedby={help} aria-invalid={invalid} />;
  else if (f.kind === "select")
    control = (
      <select id={id} name={id} className="input" defaultValue="" aria-describedby={help} aria-invalid={invalid}>
        <option value="">Choose one</option>
        {f.options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    );
  else if (f.kind === "boolean")
    control = (
      <select id={id} name={id} className="input" defaultValue="" aria-describedby={help} aria-invalid={invalid}>
        <option value="">Choose one</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    );
  else if (f.kind === "number" || f.kind === "money" || f.kind === "percent")
    control = <input id={id} name={id} type="number" min={0} max={f.kind === "percent" ? 100 : undefined} inputMode="numeric" className="input" aria-describedby={help} aria-invalid={invalid} />;
  else control = <input id={id} name={id} className="input" aria-describedby={help} aria-invalid={invalid} />;

  return (
    <div>
      <Label htmlFor={id} optional={!f.required}>{f.label}</Label>
      {f.help && <p id={`${id}-help`} className="field-help mt-0 mb-1.5">{f.help}</p>}
      {control}
      {error && <p id={errId} className="field-error">{error}</p>}
    </div>
  );
}

export function IdeaForm({ ideaId, fields }: { ideaId: string; fields: Field[] }) {
  const { pending, result, run } = useRun();
  const [isBusiness, setIsBusiness] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // Check each field here so the officer sees exactly which one needs fixing.
    const next: Record<string, string> = {};
    const val = (name: string) => String(fd.get(name) ?? "").trim();
    if (val("title").length < 5) next.title = "Give the idea a title of at least 5 characters.";
    if (val("summary").length < 40) next.summary = `Write at least 40 characters (${val("summary").length} so far).`;
    for (const f of fields) if (f.required && val(`a_${f.key}`) === "") next[`a_${f.key}`] = `Answer "${f.label}".`;
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    run(() => submitAssisted(ideaId, fd));
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6" noValidate>
      <section className="card grid gap-5 p-5" aria-labelledby="h-basics">
        <h2 id="h-basics" className="text-lg">The idea</h2>
        <div>
          <Label htmlFor="title">Idea title</Label>
          <input id="title" name="title" className="input" maxLength={200} aria-describedby={errors.title ? "title-help title-error" : "title-help"} aria-invalid={errors.title ? true : undefined} />
          <p id="title-help" className="field-help">At least 5 characters. Use the citizen&apos;s own words.</p>
          {errors.title && <p id="title-error" className="field-error">{errors.title}</p>}
        </div>
        <div>
          <Label htmlFor="summary">Short summary</Label>
          <textarea id="summary" name="summary" className="input min-h-28" maxLength={2000} aria-describedby={errors.summary ? "summary-help summary-error" : "summary-help"} aria-invalid={errors.summary ? true : undefined} />
          <p id="summary-help" className="field-help">At least 40 characters: what it is and who it helps.</p>
          {errors.summary && <p id="summary-error" className="field-error">{errors.summary}</p>}
        </div>
        {fields.map((f) => (
          <AnswerInput key={f.key} f={f} error={errors[`a_${f.key}`]} />
        ))}
      </section>

      <section className="card grid gap-5 p-5" aria-labelledby="h-facts">
        <h2 id="h-facts" className="text-lg">About the business</h2>
        <div className="sm:max-w-sm">
          <Label htmlFor="is_business" optional>Is this a business?</Label>
          <select id="is_business" name="is_business" className="input" value={isBusiness} onChange={(e) => setIsBusiness(e.target.value)}>
            <option value="">Not answered</option>
            <option value="yes">Yes</option>
            <option value="no">No, a community or non-business idea</option>
          </select>
        </div>
        {isBusiness === "yes" && (
          <div className="sm:max-w-sm">
            <Label htmlFor="business_stage" optional>Business stage</Label>
            <select id="business_stage" name="business_stage" className="input" defaultValue="">
              <option value="">Not answered</option>
              <option value="idea">Still an idea</option>
              <option value="startup">Start-up</option>
              <option value="existing">Existing business</option>
            </select>
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="citizen_ownership_pct" optional>Citizen ownership (%)</Label>
            <input id="citizen_ownership_pct" name="citizen_ownership_pct" type="number" min={0} max={100} inputMode="numeric" className="input" />
          </div>
          <div>
            <Label htmlFor="funding_needed" optional>Funding needed (BWP)</Label>
            <input id="funding_needed" name="funding_needed" type="number" min={0} inputMode="numeric" className="input" />
          </div>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="collateral_shortfall" className="h-5 w-5 accent-[var(--primary)]" />
          <span>The citizen doesn&apos;t have enough collateral for a loan</span>
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="wants_equity" className="h-5 w-5 accent-[var(--primary)]" />
          <span>The citizen is open to an equity partner</span>
        </label>
      </section>

      <p aria-live="polite" className="sr-only">
        {Object.keys(errors).length > 0 ? `${Object.keys(errors).length} ${Object.keys(errors).length === 1 ? "field needs" : "fields need"} fixing.` : ""}
      </p>
      <Result result={result} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Submitting" : "Submit for the citizen"}
        </button>
        <p className="text-[0.9rem] text-muted">After you submit, we email the citizen an invite to claim the idea.</p>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------------------------- */

export function ResendInviteButton({ ideaId }: { ideaId: string }) {
  const { pending, result, run } = useRun();
  return (
    <div className="grid gap-3">
      <button type="button" className="btn btn-secondary justify-self-start" disabled={pending} onClick={() => run(() => resendInvite(ideaId))}>
        {pending ? "Sending" : "Send the invite again"}
      </button>
      <Result result={result} />
    </div>
  );
}

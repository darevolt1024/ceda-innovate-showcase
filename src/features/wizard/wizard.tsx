"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { formatDate, formatPula, formatTime, TRACK_LABEL } from "@/lib/format";
import { findSimilar, saveDraft, submitIdea, type DraftPatch, type SimilarIdea } from "./actions";
import { describedBy, FieldShell, YesNo } from "./field";
import { Uploads } from "./uploads";
import { CoachPanel } from "@/features/evaluation/coach-panel";
import { STEPS, type Attachment, type CedaQuestion, type FormField, type RequiredDoc, type WizardChallenge, type WizardIdea } from "./types";

type Props = {
  idea: WizardIdea;
  challenge: WizardChallenge;
  fields: FormField[];
  docs: RequiredDoc[];
  initialAttachments: Attachment[];
  question: CedaQuestion;
  userId: string;
};

/** Everything the person can type, kept as strings while editing. */
type FormState = {
  title: string;
  summary: string;
  answers: Record<string, string>;
  is_business: "yes" | "no" | "";
  business_stage: string;
  citizen_ownership_pct: string;
  funding_needed: string;
  collateral_shortfall: boolean;
  wants_equity: boolean;
  ai_opt_in: boolean;
  award_consent: boolean;
};

type SaveState = { kind: "idle" | "saving" | "saved" | "error"; at?: string; message?: string };

const NUMBER_KINDS = new Set(["number", "money", "percent"]);
const BUSINESS_STAGES = [
  { value: "idea", label: "Idea, not trading yet" },
  { value: "startup", label: "Start-up, trading for less than two years" },
  { value: "existing", label: "Existing business" },
];

function initialState(idea: WizardIdea, fields: FormField[]): FormState {
  const answers: Record<string, string> = {};
  for (const f of fields) {
    const v = idea.answers[f.key];
    if (v === null || v === undefined) answers[f.key] = "";
    else if (f.kind === "boolean") answers[f.key] = v === true || v === "yes" ? "yes" : v === false || v === "no" ? "no" : "";
    else answers[f.key] = String(v);
  }
  return {
    title: idea.title,
    summary: idea.summary,
    answers,
    is_business: idea.is_business === null ? "" : idea.is_business ? "yes" : "no",
    business_stage: idea.business_stage ?? "",
    citizen_ownership_pct: idea.citizen_ownership_pct === null ? "" : String(idea.citizen_ownership_pct),
    funding_needed: idea.funding_needed === null ? "" : String(idea.funding_needed),
    collateral_shortfall: idea.collateral_shortfall,
    wants_equity: idea.wants_equity,
    ai_opt_in: idea.ai_opt_in,
    award_consent: idea.award_consent,
  };
}

const toNumber = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s));

/** Turn the form into the columns saveDraft writes. */
function toPatch(s: FormState, fields: FormField[], isCitizen: boolean): DraftPatch {
  const answers: Record<string, string | number | boolean | null> = {};
  for (const f of fields) {
    const v = s.answers[f.key] ?? "";
    if (f.kind === "boolean") answers[f.key] = v === "" ? null : v === "yes";
    else if (NUMBER_KINDS.has(f.kind)) answers[f.key] = toNumber(v);
    else answers[f.key] = v;
  }
  const patch: DraftPatch = { title: s.title, summary: s.summary, answers, ai_opt_in: s.ai_opt_in, award_consent: s.award_consent };
  if (isCitizen) {
    const pct = toNumber(s.citizen_ownership_pct);
    const funding = toNumber(s.funding_needed);
    patch.is_business = s.is_business === "" ? null : s.is_business === "yes";
    patch.business_stage = s.is_business === "yes" && s.business_stage ? (s.business_stage as "idea" | "startup" | "existing") : null;
    patch.citizen_ownership_pct = pct !== null && pct >= 0 && pct <= 100 ? pct : null;
    patch.funding_needed = funding !== null && funding >= 0 ? funding : null;
    patch.collateral_shortfall = s.collateral_shortfall;
    patch.wants_equity = s.wants_equity;
  }
  return patch;
}

/** Errors for one wizard step (0-5). Keys match the field ids used below. */
function stepErrors(step: number, s: FormState, fields: FormField[], isCitizen: boolean, docs: RequiredDoc[], attachments: Attachment[]) {
  const e: Record<string, string> = {};
  if (step === 1 && s.title.trim().length < 5) e.title = "Give your idea a title of at least 5 characters.";
  if (step === 2 && s.summary.trim().length < 40) e.summary = `Write at least 40 characters (${s.summary.trim().length} so far).`;
  for (const f of fields.filter((x) => x.step === step + 1)) {
    const v = (s.answers[f.key] ?? "").trim();
    if (f.required && v === "") e[`a_${f.key}`] = f.kind === "select" || f.kind === "boolean" ? "Choose an answer to continue." : "Fill this in to continue.";
    else if (v !== "" && NUMBER_KINDS.has(f.kind) && (Number.isNaN(Number(v)) || Number(v) < 0)) e[`a_${f.key}`] = "Enter a number of 0 or more.";
    else if (v !== "" && f.kind === "percent" && Number(v) > 100) e[`a_${f.key}`] = "Enter a percentage between 0 and 100.";
  }
  if (step === 4 && isCitizen) {
    if (s.is_business === "") e.is_business = "Choose yes or no.";
    if (s.is_business === "yes") {
      if (!s.business_stage) e.business_stage = "Choose the stage your business is at.";
      const pct = toNumber(s.citizen_ownership_pct);
      if (pct === null || pct < 0 || pct > 100) e.citizen_ownership_pct = "Enter a percentage between 0 and 100.";
    }
    const funding = toNumber(s.funding_needed);
    if (funding === null || funding < 0) e.funding_needed = "Enter an amount in pula. Enter 0 if you don't need finance.";
  }
  if (step === 5) {
    for (const d of docs.filter((x) => x.required)) {
      if (!attachments.some((a) => a.required_document_id === d.id && a.scan_status === "clean")) e[`doc.${d.id}`] = `Upload ${d.label.toLowerCase()} to continue.`;
    }
  }
  return e;
}

export function Wizard({ idea, challenge, fields, docs, initialAttachments, question, userId }: Props) {
  const isCitizen = idea.track_key === "citizen";
  const isResubmission = idea.stage_key === "feedback";
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(() => initialState(idea, fields));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<Attachment[]>(initialAttachments);
  const [save, setSave] = useState<SaveState>({ kind: "saved", at: idea.updated_at });
  const [similar, setSimilar] = useState<SimilarIdea[] | null>(null);
  const [changeNote, setChangeNote] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, startSubmit] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // ---------- Autosave: debounce while typing, save at once on blur ----------
  const latest = useRef(form);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);

  async function flushSave(): Promise<void> {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (inFlight.current) await inFlight.current; // wait for the save already running
    if (!dirty.current) return;
    dirty.current = false;
    setSave({ kind: "saving" });
    inFlight.current = (async () => {
      const res = await saveDraft(idea.id, toPatch(latest.current, fields, isCitizen)).catch(() => null);
      if (res && res.ok) setSave({ kind: "saved", at: res.savedAt });
      else {
        dirty.current = true;
        setSave({ kind: "error", message: res && !res.ok ? res.error : "Not saved. Check your connection." });
      }
    })();
    await inFlight.current;
    inFlight.current = null;
  }

  useEffect(() => { latest.current = form; }, [form]);

  function update(patch: Partial<FormState>) {
    // Keep the ref current straight away so a save on blur sends what was just typed.
    latest.current = { ...latest.current, ...patch };
    setForm((f) => ({ ...f, ...patch }));
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flushSave(); }, 1200);
  }
  const setAnswer = (key: string, value: string) => update({ answers: { ...latest.current.answers, [key]: value } });
  const onBlur = () => { void flushSave(); };

  // Save before the tab closes, and warn if something is still unsaved.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // ---------- Step changes ----------
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  async function refreshSimilar() {
    await flushSave();
    setSimilar(await findSimilar(idea.id).catch(() => []));
  }

  async function goTo(target: number) {
    setErrors({});
    setSubmitError("");
    await flushSave();
    setStep(target);
    if (target === 2) void refreshSimilar();
  }

  async function next() {
    const e = stepErrors(step, form, fields, isCitizen, docs, attachments);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      document.getElementById(Object.keys(e)[0])?.focus();
      return;
    }
    if (step < STEPS.length - 1) await goTo(step + 1);
    else await submit();
  }

  async function submit() {
    setSubmitError("");
    // Check every step first so the person lands on the first thing to fix.
    for (let i = 0; i < STEPS.length; i++) {
      const e = stepErrors(i, form, fields, isCitizen, docs, attachments);
      if (Object.keys(e).length > 0) {
        await goTo(i);
        setErrors(e);
        setSubmitError(`Something on "${STEPS[i]}" needs your attention before you submit.`);
        return;
      }
    }
    if (attachments.some((a) => a.scan_status === "pending")) {
      setSubmitError("Wait for your documents to finish checking before you submit.");
      return;
    }
    if (isResubmission && changeNote.trim() === "") {
      setErrors({ change_note: "Tell CEDA what you changed." });
      document.getElementById("change_note")?.focus();
      return;
    }
    await flushSave();
    if (dirty.current) {
      setSubmitError("Your latest changes are not saved yet. Check your connection and try again.");
      return;
    }
    startSubmit(async () => {
      const res = await submitIdea(idea.id, isResubmission ? changeNote : null);
      // submitIdea redirects on success, so we only get here with an error.
      if (res?.error) setSubmitError(res.error);
    });
  }

  // ---------- Render helpers ----------
  const stepFields = (n: number) => fields.filter((f) => f.step === n + 1);

  function renderField(f: FormField) {
    const id = `a_${f.key}`;
    const value = form.answers[f.key] ?? "";
    const error = errors[id];
    const aria = describedBy(id, f.help, error);
    if (f.kind === "boolean") {
      return (
        <FieldShell key={f.key} id={id} label={f.label} required={f.required} help={f.help} error={error} asGroup>
          <YesNo name={id} value={value as "yes" | "no" | ""} onChange={(v) => { setAnswer(f.key, v); }} onBlur={onBlur} invalid={!!error} />
        </FieldShell>
      );
    }
    let control;
    if (f.kind === "textarea") {
      control = <textarea id={id} className="input" value={value} maxLength={10000} onChange={(e) => setAnswer(f.key, e.target.value)} onBlur={onBlur} {...aria} />;
    } else if (f.kind === "select") {
      control = (
        <select id={id} className="input" value={value} onChange={(e) => setAnswer(f.key, e.target.value)} onBlur={onBlur} {...aria}>
          <option value="">Choose one</option>
          {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    } else if (NUMBER_KINDS.has(f.kind)) {
      control = (
        <div className="flex items-center gap-2">
          {f.kind === "money" && <span className="text-muted" aria-hidden="true">P</span>}
          <input
            id={id} type="number" inputMode="decimal" min={0} max={f.kind === "percent" ? 100 : undefined}
            className="input max-w-56" value={value}
            onChange={(e) => setAnswer(f.key, e.target.value)} onBlur={onBlur} {...aria}
          />
          {f.kind === "percent" && <span className="text-muted" aria-hidden="true">%</span>}
        </div>
      );
    } else {
      control = <input id={id} type="text" className="input" value={value} maxLength={500} onChange={(e) => setAnswer(f.key, e.target.value)} onBlur={onBlur} {...aria} />;
    }
    return (
      <FieldShell key={f.key} id={id} label={f.label} required={f.required} help={f.help} error={error}>
        {control}
      </FieldShell>
    );
  }

  function renderCitizenFacts() {
    return (
      <>
        <FieldShell id="is_business" label="Is this idea a business?" required help="Some ideas help a community without being a business. Both are welcome." error={errors.is_business} asGroup>
          <YesNo name="is_business" value={form.is_business} onChange={(v) => update({ is_business: v })} onBlur={onBlur} invalid={!!errors.is_business} />
        </FieldShell>
        {form.is_business === "yes" && (
          <>
            <FieldShell id="business_stage" label="What stage is the business at?" required error={errors.business_stage}>
              <select id="business_stage" className="input" value={form.business_stage} onChange={(e) => update({ business_stage: e.target.value })} onBlur={onBlur} {...describedBy("business_stage", null, errors.business_stage)}>
                <option value="">Choose one</option>
                {BUSINESS_STAGES.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </select>
            </FieldShell>
            <FieldShell id="citizen_ownership_pct" label="Share owned by citizens of Botswana" required help="CEDA supports citizen-owned and citizen-led businesses." error={errors.citizen_ownership_pct}>
              <div className="flex items-center gap-2">
                <input id="citizen_ownership_pct" type="number" inputMode="decimal" min={0} max={100} className="input max-w-40" value={form.citizen_ownership_pct} onChange={(e) => update({ citizen_ownership_pct: e.target.value })} onBlur={onBlur} {...describedBy("citizen_ownership_pct", true, errors.citizen_ownership_pct)} />
                <span className="text-muted" aria-hidden="true">%</span>
              </div>
            </FieldShell>
          </>
        )}
        <FieldShell id="funding_needed" label="Funding you think you'll need (BWP)" required help="A rough figure is fine. Enter 0 if your idea doesn't need finance." error={errors.funding_needed}>
          <div className="flex items-center gap-2">
            <span className="text-muted" aria-hidden="true">P</span>
            <input id="funding_needed" type="number" inputMode="decimal" min={0} className="input max-w-56" value={form.funding_needed} onChange={(e) => update({ funding_needed: e.target.value })} onBlur={onBlur} {...describedBy("funding_needed", true, errors.funding_needed)} />
          </div>
        </FieldShell>
        <fieldset className="grid gap-3">
          <legend className="field-label">Anything else we should know?<span className="ml-2 text-[0.8rem] font-normal text-muted">Optional</span></legend>
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" checked={form.collateral_shortfall} onChange={(e) => { update({ collateral_shortfall: e.target.checked }); }} onBlur={onBlur} />
            <span>I may not have enough security (collateral) for a loan</span>
          </label>
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" checked={form.wants_equity} onChange={(e) => { update({ wants_equity: e.target.checked }); }} onBlur={onBlur} />
            <span>I&apos;m open to an equity partner, including a joint venture with a non-citizen</span>
          </label>
        </fieldset>
      </>
    );
  }

  function renderReview() {
    const rows: { label: string; value: string; step: number }[] = [
      { label: "Title", value: form.title, step: 1 },
      ...stepFields(1).map((f) => ({ label: f.label, value: displayAnswer(f), step: 1 })),
      { label: "Summary", value: form.summary, step: 2 },
      ...stepFields(2).map((f) => ({ label: f.label, value: displayAnswer(f), step: 2 })),
      ...stepFields(3).map((f) => ({ label: f.label, value: displayAnswer(f), step: 3 })),
      ...stepFields(4).map((f) => ({ label: f.label, value: displayAnswer(f), step: 4 })),
    ];
    if (isCitizen) {
      rows.push({ label: "A business?", value: form.is_business === "yes" ? `Yes${form.business_stage ? `, ${BUSINESS_STAGES.find((b) => b.value === form.business_stage)?.label.toLowerCase()}` : ""}` : form.is_business === "no" ? "No" : "", step: 4 });
      if (form.is_business === "yes") rows.push({ label: "Citizen ownership", value: form.citizen_ownership_pct ? `${form.citizen_ownership_pct}%` : "", step: 4 });
      rows.push({ label: "Funding needed", value: toNumber(form.funding_needed) !== null ? formatPula(toNumber(form.funding_needed)) : "", step: 4 });
    }
    return (
      <section aria-labelledby="review-h" className="border-t border-border pt-6">
        <h3 id="review-h" className="text-lg">Check your answers</h3>
        <dl className="mt-3 divide-y divide-rule">
          {rows.map((r, i) => (
            <div key={i} className="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:gap-4">
              <dt className="font-semibold text-muted text-sm">{r.label}</dt>
              <dd className="min-w-0 whitespace-pre-line break-words">{r.value.trim() ? (r.value.length > 300 ? r.value.slice(0, 300) + "..." : r.value) : <span className="text-muted">Not answered yet</span>}</dd>
              <dd>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => goTo(r.step)}>
                  Change<span className="sr-only"> {r.label.toLowerCase()}</span>
                </button>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  function displayAnswer(f: FormField) {
    const v = form.answers[f.key] ?? "";
    if (f.kind === "boolean") return v === "yes" ? "Yes" : v === "no" ? "No" : "";
    if (f.kind === "money" && v !== "") return formatPula(Number(v));
    if (f.kind === "percent" && v !== "") return `${v}%`;
    return v;
  }

  const errorCount = Object.keys(errors).length;
  const isLast = step === STEPS.length - 1;

  return (
    <div className="container-page py-8 md:py-10">
      {/* Title row with the autosave indicator */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl">{isResubmission ? "Update your idea" : form.title.trim() || "New idea"}</h1>
          <p className="mt-1 text-muted">
            <span className="mono">{idea.ref}</span>
            {isResubmission ? " · CEDA asked for more information" : " · only you can see this until you submit"}
          </p>
        </div>
        <p className="text-sm text-muted" role="status" aria-live="polite">
          {save.kind === "saving" && "Saving..."}
          {save.kind === "saved" && save.at && `Saved ${formatTime(save.at)}`}
          {save.kind === "error" && (
            <span className="text-negative">
              {save.message}{" "}
              <button type="button" className="underline" onClick={() => { dirty.current = true; void flushSave(); }}>Try again</button>
            </span>
          )}
        </p>
      </div>

      {isResubmission && question && (
        <div className="notice mt-6" role="note">
          <p className="font-semibold">CEDA&apos;s question, {formatDate(question.created_at, true)}</p>
          <p className="mt-1 whitespace-pre-line">{question.body}</p>
          <p className="mt-2 text-sm">Change your answers below, then tell CEDA what you changed on the last step. Your idea keeps its place.</p>
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8">
        {/* Step list: desktop only. On phones the card header shows "Step 2 of 6". */}
        <nav aria-label="Steps" className="hidden md:sticky md:top-6 md:block">
          <ol className="grid gap-0.5">
            {STEPS.map((name, i) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === step ? "step" : undefined}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-[6px] px-2.5 text-left text-[0.95rem] hover:bg-raised ${i === step ? "bg-active font-semibold text-text" : "text-muted"}`}
                >
                  <span className={`grid size-6 flex-none place-items-center rounded-full border text-[0.8rem] ${i < step ? "border-text bg-text text-surface" : "border-control"}`} aria-hidden="true">
                    {i + 1}
                  </span>
                  {name}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <form
          className="card"
          noValidate
          onSubmit={(e) => { e.preventDefault(); void next(); }}
        >
          <header className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5">
            <h2 ref={headingRef} tabIndex={-1} className="text-xl outline-none">{STEPS[step]}</h2>
            <span className="text-sm text-muted">Step {step + 1} of {STEPS.length}</span>
          </header>
          <div className="px-5 pt-3" aria-hidden="true">
            <div className="h-1 overflow-hidden rounded-sm bg-active">
              <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
            </div>
          </div>

          <div className="grid gap-6 p-5">
            {errorCount > 0 && (
              <p className="notice notice-neg" role="alert">
                {errorCount === 1 ? "One answer needs your attention." : `${errorCount} answers need your attention.`} They are marked below.
              </p>
            )}

            {step === 0 && (
              <>
                <dl className="grid gap-4">
                  <div>
                    <dt className="field-label">Track</dt>
                    <dd>{TRACK_LABEL[idea.track_key]} <span className="text-muted">({isCitizen ? "citizen track" : "staff track"})</span></dd>
                  </div>
                  <div>
                    <dt className="field-label">Challenge</dt>
                    <dd>{challenge ? <>Answering <b>{challenge.title}</b>, closes {formatDate(challenge.closes_at)}</> : "Open idea, not linked to a challenge"}</dd>
                  </div>
                </dl>
                <p className="notice notice-info">
                  {isCitizen
                    ? "Grow Botswana ideas are measured in jobs, citizen ownership, and support for young people and women."
                    : "Improve CEDA ideas go to the department that owns the process and are tried at one branch first."}{" "}
                  To use a different track or challenge, start a new idea from My ideas.
                </p>
              </>
            )}

            {step === 1 && (
              <>
                <FieldShell id="title" label="Give your idea a short title" required help="Say what it does, in under 10 words." error={errors.title}>
                  <input id="title" type="text" className="input" value={form.title} maxLength={200} onChange={(e) => update({ title: e.target.value })} onBlur={onBlur} {...describedBy("title", true, errors.title)} />
                </FieldShell>
                {stepFields(1).map(renderField)}
              </>
            )}

            {step === 2 && (
              <>
                <FieldShell id="summary" label="Sum up your idea in two or three sentences" required help="At least 40 characters. Evaluators read this first." error={errors.summary}>
                  <textarea id="summary" className="input" value={form.summary} maxLength={2000} onChange={(e) => update({ summary: e.target.value })} onBlur={() => { void refreshSimilar(); }} {...describedBy("summary", true, errors.summary)} />
                </FieldShell>
                {similar && similar.length > 0 && (
                  <div className="notice notice-info" role="status">
                    <p className="font-semibold">Before you go on</p>
                    <ul className="mt-1 grid gap-1">
                      {similar.map((s) => (
                        <li key={s.idea_id}>
                          {s.relation === "your_earlier_idea" ? "Similar to your earlier idea " : "Similar to awarded idea "}
                          <b>{s.title || "Untitled"}</b> <span className="mono text-sm">({s.ref})</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-sm">If yours builds on it, say what is different. The time on each receipt shows which came first.</p>
                  </div>
                )}
                {stepFields(2).map(renderField)}
              </>
            )}

            {step === 3 && (stepFields(3).length > 0 ? stepFields(3).map(renderField) : <p className="text-muted">Nothing to answer on this step. Continue to the next one.</p>)}

            {step === 4 && (
              <>
                {stepFields(4).map(renderField)}
                {isCitizen && renderCitizenFacts()}
              </>
            )}

            {step === 5 && (
              <>
                <Uploads ideaId={idea.id} userId={userId} docs={docs} attachments={attachments} setAttachments={setAttachments} errors={errors} />

                <fieldset className="grid gap-4 border-t border-border pt-6">
                  <legend className="sr-only">Your choices</legend>
                  <label className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 size-5 flex-none accent-[var(--primary)]" checked={form.ai_opt_in} onChange={(e) => update({ ai_opt_in: e.target.checked })} onBlur={onBlur} aria-describedby="ai-help" />
                    <span>
                      <span className="font-semibold">Allow a neutral AI summary for evaluators</span>
                      <span id="ai-help" className="field-help block">A neutral AI summary may help evaluators. Names and contact details are removed first. AI never scores. Saying no does not affect your idea.</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 size-5 flex-none accent-[var(--primary)]" checked={form.award_consent} onChange={(e) => update({ award_consent: e.target.checked })} onBlur={onBlur} aria-describedby="award-help" />
                    <span>
                      <span className="font-semibold">If my idea is awarded, CEDA may show it on the public awards wall</span>
                      <span id="award-help" className="field-help block">Nothing about your idea is published unless you tick this.</span>
                    </span>
                  </label>
                </fieldset>

                {form.ai_opt_in && <CoachPanel ideaId={idea.id} beforeCheck={flushSave} />}

                {renderReview()}

                {isResubmission && (
                  <FieldShell id="change_note" label="What did you change?" required help="CEDA sees this note next to your updated idea." error={errors.change_note}>
                    <textarea id="change_note" className="input" value={changeNote} maxLength={5000} onChange={(e) => setChangeNote(e.target.value)} {...describedBy("change_note", true, errors.change_note)} />
                  </FieldShell>
                )}
              </>
            )}

            {submitError && <p className="notice notice-neg" role="alert">{submitError}</p>}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
            <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={() => goTo(step - 1)}>Back</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {isLast ? (submitting ? "Submitting..." : isResubmission ? "Resubmit idea" : "Submit idea") : "Continue"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

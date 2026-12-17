"use client";
import { DISTRICTS } from "@/lib/districts";
import { PhoneField } from "@/features/auth/form-parts";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  sendMessage, withdrawIdea, requestAppeal, markHandedOff,
  updateProfile, updateSubscriptions, requestDeletion, type FormState,
} from "./actions";

const empty: FormState = {};

/** Shows the result of a form: errors in red, success in green. Announced to screen readers. */
function Result({ state }: { state: FormState }) {
  return (
    <div aria-live="polite">
      {state.error && <p className="field-error" role="alert">{state.error}</p>}
      {state.ok && <p className="notice notice-pos mt-2 text-sm">{state.ok}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Secure thread reply
// ---------------------------------------------------------------------------
export function ReplyForm({ ideaId }: { ideaId: string }) {
  const [state, action, pending] = useActionState(sendMessage, empty);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="mt-4 grid gap-2">
      <input type="hidden" name="idea_id" value={ideaId} />
      <label htmlFor="reply-body" className="field-label">Reply to the CEDA team</label>
      <textarea id="reply-body" name="body" rows={4} maxLength={5000} required className="input min-h-28 py-2"
        aria-invalid={state.error ? true : undefined} aria-describedby="reply-help" />
      <p id="reply-help" className="field-help">Only you and the CEDA team working on your idea can read these messages.</p>
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Sending" : "Send message"}</button></div>
      <Result state={state} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Withdraw (with a confirm dialog)
// ---------------------------------------------------------------------------
export function WithdrawButton({ ideaId, ideaRef }: { ideaId: string; ideaRef: string }) {
  const [state, action, pending] = useActionState(withdrawIdea, empty);
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <div>
      <button type="button" className="btn btn-secondary" onClick={() => dialogRef.current?.showModal()}>Withdraw this idea</button>
      <Result state={state} />
      <dialog ref={dialogRef} aria-labelledby="withdraw-title"
        className="card m-auto w-[min(28rem,calc(100vw-32px))] p-5 text-text backdrop:bg-ink/50">
        <h2 id="withdraw-title" className="text-xl">Withdraw <span className="mono">{ideaRef}</span>?</h2>
        <p className="mt-2">CEDA will stop reviewing it. You can&apos;t undo this, but your receipts still prove what you sent and when.</p>
        <form action={action} onSubmit={() => dialogRef.current?.close()} className="mt-4 flex flex-wrap gap-2">
          <input type="hidden" name="idea_id" value={ideaId} />
          <button type="submit" className="btn btn-danger" disabled={pending}>Yes, withdraw it</button>
          <button type="button" className="btn btn-secondary" onClick={() => dialogRef.current?.close()}>Keep my idea</button>
        </form>
      </dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Request a review of a decline
// ---------------------------------------------------------------------------
export function AppealForm({ ideaId }: { ideaId: string }) {
  const [state, action, pending] = useActionState(requestAppeal, empty);
  const [open, setOpen] = useState(false);
  if (!open) {
    return <button type="button" className="btn btn-primary" onClick={() => setOpen(true)} aria-expanded={false}>Request a review</button>;
  }
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="idea_id" value={ideaId} />
      <fieldset>
        <legend className="field-label">Why are you asking for a review?</legend>
        <div className="grid gap-1">
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name="grounds_type" value="new_information" required /> I have new information
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name="grounds_type" value="process_not_followed" /> The process wasn&apos;t followed
          </label>
        </div>
      </fieldset>
      <div>
        <label htmlFor="appeal-grounds" className="field-label">What did the committee miss?</label>
        <textarea id="appeal-grounds" name="grounds" rows={5} minLength={20} maxLength={5000} required className="input min-h-32 py-2"
          aria-describedby="appeal-help" aria-invalid={state.error ? true : undefined} />
        <p id="appeal-help" className="field-help">Point to facts, documents or figures. At least 20 characters.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Sending" : "Send review request"}</button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      <Result state={state} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// "I've applied at online.ceda.co.bw"
// ---------------------------------------------------------------------------
export function HandedOffButton({ ideaId }: { ideaId: string }) {
  const [state, action, pending] = useActionState(markHandedOff, empty);
  return (
    <form action={action}>
      <input type="hidden" name="idea_id" value={ideaId} />
      <button type="submit" className="btn btn-secondary" disabled={pending}>I&apos;ve applied at online.ceda.co.bw</button>
      <Result state={state} />
    </form>
  );
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  return <button type="button" className="btn btn-secondary print:hidden" onClick={() => window.print()}>{label}</button>;
}

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------
export function ProfileForm({ fullName, phone, email, district, omang }: { fullName: string; phone: string; email: string; district: string; omang: string }) {
  const [state, action, pending] = useActionState(updateProfile, empty);
  return (
    <form action={action} className="grid gap-4">
      <div>
        <label htmlFor="full_name" className="field-label">Full name</label>
        <input id="full_name" name="full_name" defaultValue={fullName} required minLength={2} maxLength={120} className="input" autoComplete="name" />
      </div>
      <PhoneField id="phone" defaultValue={phone} help="So the Innovation Unit can call you about your idea." />
      <div>
        <label htmlFor="omang" className="field-label">Omang number</label>
        <input id="omang" name="omang" required inputMode="numeric" maxLength={11} defaultValue={omang} className="input" autoComplete="off" aria-describedby="omang-help" />
        <p id="omang-help" className="field-help">The 9 digits on your Omang card. Only you can see it here; reviewers never do.</p>
      </div>
      <div>
        <label htmlFor="district" className="field-label">District you live in</label>
        <select id="district" name="district" defaultValue={district} className="input" required aria-describedby="district-help">
          <option value="" disabled>Choose your district</option>
          {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
        </select>
        <p id="district-help" className="field-help">Only counted in totals that CEDA reviewers see, never shown next to your name.</p>
      </div>
      <div>
        <p className="field-label">Email</p>
        <p>{email}</p>
        <p className="field-help">To change your email or password, go to sign-in and security.</p>
      </div>
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Save details"}</button></div>
      <Result state={state} />
    </form>
  );
}

export function SubscriptionsForm({ statusUpdates, newChallenges }: { statusUpdates: boolean; newChallenges: boolean }) {
  const [state, action, pending] = useActionState(updateSubscriptions, empty);
  return (
    <form action={action} className="grid gap-3">
      <label className="flex min-h-11 items-start gap-3">
        <input type="checkbox" name="email_status_updates" defaultChecked={statusUpdates} className="mt-1 h-5 w-5" />
        <span><span className="font-medium">Email me when my idea changes stage or CEDA messages me</span></span>
      </label>
      <label className="flex min-h-11 items-start gap-3">
        <input type="checkbox" name="email_new_challenges" defaultChecked={newChallenges} className="mt-1 h-5 w-5" />
        <span><span className="font-medium">Email me when CEDA opens a new challenge</span></span>
      </label>
      <p className="field-help">Emails never contain your idea. They say that something changed and link back here, so you sign in to read the details.</p>
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Save alert settings"}</button></div>
      <Result state={state} />
    </form>
  );
}

export function DeletionForm({ alreadyRequested }: { alreadyRequested: boolean }) {
  const [state, action, pending] = useActionState(requestDeletion, empty);
  if (alreadyRequested && !state.ok) {
    return <p className="notice notice-info text-sm">We have your request to delete your account. We&apos;ll confirm within 30 days.</p>;
  }
  return (
    <form action={action} className="grid gap-3">
      <div>
        <label htmlFor="dsr-note" className="field-label">Anything we should know? (optional)</label>
        <textarea id="dsr-note" name="note" rows={3} maxLength={1000} className="input min-h-24 py-2" />
      </div>
      <p className="field-help">Ideas still under review are kept until their decision, then deleted. Receipts stay as fingerprints only, so priority can still be proved.</p>
      <div><button type="submit" className="btn btn-secondary" disabled={pending}>Ask us to delete my account</button></div>
      <Result state={state} />
    </form>
  );
}

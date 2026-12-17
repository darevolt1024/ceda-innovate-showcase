"use client";
import { useActionState, useEffect, useRef } from "react";
import { postMessage, type ActionResult } from "./actions";

/** Ask the innovator a question in the secure thread (shown to them without staff names). */
export function MessageForm({ ideaId, back }: { ideaId: string; back: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(postMessage, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="mt-3">
      <input type="hidden" name="ideaId" value={ideaId} />
      <input type="hidden" name="back" value={back} />
      <label htmlFor="msg-body" className="field-label">Ask the innovator a question</label>
      <p id="msg-help" className="field-help">They see it in their secure thread. Don&apos;t include your name or other submissions.</p>
      <textarea id="msg-body" name="body" className="input mt-1" aria-describedby="msg-help" maxLength={5000} required aria-invalid={state && !state.ok ? true : undefined} />
      <p className={state?.ok ? "mt-2 text-sm text-positive" : "field-error"} role="status" aria-live="polite">
        {state ? (state.ok ? state.message : state.error) : ""}
      </p>
      <button type="submit" className="btn btn-secondary mt-1" disabled={pending}>{pending ? "Sending…" : "Send question"}</button>
    </form>
  );
}

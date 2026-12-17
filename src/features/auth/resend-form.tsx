"use client";
import { useActionState, useEffect, useState } from "react";
import { resendVerification } from "@/app/auth/actions";
import type { FormState } from "./schemas";
import { Field, FormMessage } from "./form-parts";

const WAIT_SECONDS = 30;

/** "Send the link again", with a short wait so people don't hit the email rate limit. */
export function ResendForm({ knownEmail }: { knownEmail: boolean }) {
  const [wait, setWait] = useState(WAIT_SECONDS);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await resendVerification(prev, formData);
    if (result.ok) setWait(WAIT_SECONDS); // restart the countdown after each resend
    return result;
  }, {});

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage message={state.message} tone={state.ok ? "pos" : "neg"} />
      {!knownEmail && (
        <Field name="email" label="Email address" type="email" autoComplete="email" required error={state.fieldErrors?.email} />
      )}
      <button type="submit" className="btn btn-secondary w-full" disabled={pending || wait > 0}>
        {pending ? "Sending…" : wait > 0 ? `You can resend in 0:${String(wait).padStart(2, "0")}` : "Send the link again"}
      </button>
    </form>
  );
}

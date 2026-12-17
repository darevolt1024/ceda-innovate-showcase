"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, setNewPassword } from "@/app/auth/actions";
import type { FormState } from "./schemas";
import { Field, FormMessage, NewPasswordField, SubmitButton } from "./form-parts";

export function ForgotForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});

  if (state.ok) {
    return (
      <div className="grid gap-4" role="status">
        <p className="notice notice-info">
          If an account exists for <strong>{state.values?.email}</strong>, we’ve sent it a link to choose a new password. The link
          expires in 10 minutes and works once.
        </p>
        <p className="text-[0.95rem]">Open the link on this device. Can’t see the email? Check your spam folder, or try again in a minute.</p>
        <Link href="/auth/sign-in" className="btn btn-secondary w-full">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage message={state.message} />
      <Field
        name="email"
        label="Email address"
        type="email"
        autoComplete="username"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <SubmitButton pending={pending} pendingText="Sending…">
        Email me a reset link
      </SubmitButton>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setNewPassword, {});
  const e = state.fieldErrors ?? {};

  if (state.ok) {
    return (
      <div className="grid gap-4" role="status">
        <p className="notice notice-pos">Your password has been changed, and you’ve been signed out on every other device.</p>
        <Link href="/portal" className="btn btn-primary w-full">
          Go to my ideas
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage message={state.message} />
      {state.values?.needMfa && (
        <Link href="/auth/mfa?next=/auth/reset" className="btn btn-secondary w-full">
          Confirm with my authenticator app
        </Link>
      )}
      <NewPasswordField label="New password" error={e.password} />
      <Field name="confirm" label="Type it again" type="password" autoComplete="new-password" required error={e.confirm} />
      <SubmitButton pending={pending} pendingText="Saving…">
        Save new password
      </SubmitButton>
    </form>
  );
}

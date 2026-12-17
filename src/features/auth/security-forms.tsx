"use client";
import Link from "next/link";
import { useActionState } from "react";
import { changePassword, removeFactor, signOutOtherSessions } from "@/app/auth/actions";
import type { FormState } from "./schemas";
import { CodeField, Field, FormMessage, NewPasswordField } from "./form-parts";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage message={state.message} tone={state.ok ? "pos" : state.values?.needNonce ? "info" : "neg"} />
      {state.values?.needMfa && (
        <Link href="/auth/mfa?next=/portal/account/security" className="btn btn-secondary">
          Confirm with my authenticator app
        </Link>
      )}
      <Field name="current" label="Current password" type="password" autoComplete="current-password" required error={e.current} />
      <NewPasswordField label="New password" error={e.password} />
      <Field name="confirm" label="Type the new password again" type="password" autoComplete="new-password" required error={e.confirm} />
      {state.values?.needNonce && <CodeField name="nonce" label="6-digit code from the email" error={e.nonce} />}
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </button>
      </div>
    </form>
  );
}

export function RemoveFactorForm({ factorId, name }: { factorId: string; name: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(removeFactor, {});
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(`Remove "${name}"? You'll sign in with just your password or an email code until you add another.`)) ev.preventDefault();
      }}
      className="grid gap-2"
    >
      <input type="hidden" name="factorId" value={factorId} />
      <div>
        <button type="submit" className="btn btn-secondary btn-sm" disabled={pending}>
          {pending ? "Removing…" : "Remove"}
        </button>
      </div>
      <FormMessage message={state.message} tone={state.ok ? "pos" : "neg"} />
      {state.message && !state.ok && (
        <Link href="/auth/mfa?next=/portal/account/security" className="text-sm underline">
          Confirm a code now
        </Link>
      )}
    </form>
  );
}

export function SignOutOthersForm() {
  const [state, action, pending] = useActionState<FormState>(signOutOtherSessions, {});
  return (
    <form action={action} className="grid gap-3">
      <FormMessage message={state.message} tone={state.ok ? "pos" : "neg"} />
      <div>
        <button type="submit" className="btn btn-secondary" disabled={pending}>
          {pending ? "Signing out…" : "Sign out of other devices"}
        </button>
      </div>
    </form>
  );
}

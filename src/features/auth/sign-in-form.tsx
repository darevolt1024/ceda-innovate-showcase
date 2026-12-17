"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { sendSignInCode, signInWithPassword, verifySignInCode } from "@/app/auth/actions";
import type { FormState } from "./schemas";
import { CodeField, Field, FormMessage, SubmitButton } from "./form-parts";

type Mode = "password" | "code";

/** One page, two ways in: a password, or a 6-digit code sent by email. */
export function SignInForm({ next }: { next: string }) {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");

  return (
    <div className="grid gap-5">
      <div role="group" aria-label="How do you want to sign in?" className="grid grid-cols-2 gap-1 rounded-[6px] bg-raised p-1">
        {(
          [
            ["password", "Password"],
            ["code", "Email me a code"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-11 rounded-[5px] px-3 text-[0.95rem] font-semibold ${mode === m ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "password" ? (
        <PasswordForm next={next} email={email} onEmail={setEmail} />
      ) : (
        <CodeForms next={next} email={email} onEmail={setEmail} />
      )}
    </div>
  );
}

function PasswordForm({ next, email, onEmail }: { next: string; email: string; onEmail: (v: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signInWithPassword, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage message={state.message} />
      <input type="hidden" name="next" value={next} />
      <Field
        name="email"
        label="Email address"
        type="email"
        autoComplete="username"
        required
        defaultValue={state.values?.email ?? email}
        onChange={(ev) => onEmail(ev.target.value)}
        error={e.email}
      />
      <div>
        <Field name="password" label="Password" type="password" autoComplete="current-password" required error={e.password} />
        <p className="mt-2 text-sm">
          <Link href="/auth/forgot" className="underline">
            Forgot your password?
          </Link>
        </p>
      </div>
      <SubmitButton pending={pending} pendingText="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}

function CodeForms({ next, email, onEmail }: { next: string; email: string; onEmail: (v: string) => void }) {
  const [sent, sendAction, sending] = useActionState<FormState, FormData>(sendSignInCode, {});
  const [checked, verifyAction, verifying] = useActionState<FormState, FormData>(verifySignInCode, {});

  if (!sent.ok) {
    return (
      <form action={sendAction} className="grid gap-5" noValidate>
        <FormMessage message={sent.message} />
        <Field
          name="email"
          label="Email address"
          type="email"
          autoComplete="username"
          required
          defaultValue={sent.values?.email ?? email}
          onChange={(ev) => onEmail(ev.target.value)}
          error={sent.fieldErrors?.email}
          help="We'll email you a 6-digit code. No password needed."
        />
        <SubmitButton pending={sending} pendingText="Sending…">
          Email me a code
        </SubmitButton>
      </form>
    );
  }

  const sentTo = sent.values?.email ?? email;
  return (
    <form action={verifyAction} className="grid gap-5" noValidate>
      <p className="notice notice-info" role="status">
        If an account exists for <strong>{sentTo}</strong>, we’ve sent it a 6-digit code. It expires in 10 minutes.
      </p>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="email" value={sentTo} />
      <CodeField label="6-digit code from the email" error={checked.fieldErrors?.code} />
      <SubmitButton pending={verifying} pendingText="Checking…">
        Sign in
      </SubmitButton>
      <button
        type="submit"
        formAction={sendAction}
        formNoValidate
        className="btn btn-ghost w-full"
        disabled={sending}
      >
        {sending ? "Sending…" : "Send a new code"}
      </button>
    </form>
  );
}

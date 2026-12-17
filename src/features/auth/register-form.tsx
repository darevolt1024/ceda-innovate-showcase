"use client";
import Link from "next/link";
import { useActionState } from "react";
import { register } from "@/app/auth/actions";
import { DISTRICTS } from "@/lib/districts";
import { TERMS_VERSION, type FormState } from "./schemas";
import { Field, FormMessage, NewPasswordField, PhoneField, SubmitButton } from "./form-parts";

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(register, {});
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage message={state.message} />
      <input type="hidden" name="next" value={next} />
      <Field name="fullName" label="Full name" autoComplete="name" required defaultValue={v.fullName} error={e.fullName} />
      <Field
        name="email"
        label="Email address"
        type="email"
        autoComplete="email"
        required
        defaultValue={v.email}
        error={e.email}
        help="We'll send a link to this address to confirm it's yours."
      />
      <PhoneField defaultValue={v.phone} error={e.phone} help="Botswana mobile number. So a CEDA officer can call you about your idea." />
      <Field
        name="omang"
        label="Omang number"
        inputMode="numeric"
        autoComplete="off"
        required
        maxLength={11}
        defaultValue={v.omang}
        error={e.omang}
        help="The 9 digits on your Omang card. CEDA uses it to confirm you're a citizen and eligible for support. Reviewers never see it."
      />
      <div>
        <label htmlFor="f-district" className="field-label">District you live in</label>
        <select
          id="f-district"
          name="district"
          className="input"
          required
          defaultValue={v.district ?? ""}
          aria-invalid={e.district ? true : undefined}
          aria-describedby={e.district ? "f-district-help f-district-error" : "f-district-help"}
        >
          <option value="" disabled>Choose your district</option>
          {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
        </select>
        <p id="f-district-help" className="field-help">Helps CEDA see which areas it reaches. Only counted in totals, never shown next to your name.</p>
        {e.district && <p id="f-district-error" className="field-error">{e.district}</p>}
      </div>
      <NewPasswordField error={e.password} />
      <div>
        <label className="flex items-start gap-3 text-[0.95rem]">
          <input
            type="checkbox"
            name="consent"
            defaultChecked={v.consent === "on"}
            className="mt-1 size-5 shrink-0 accent-[var(--primary)]"
            aria-invalid={e.consent ? true : undefined}
            aria-describedby={e.consent ? "f-consent-error" : undefined}
          />
          <span>
            I agree to the{" "}
            <Link href="/pages/terms" className="underline" target="_blank">
              terms of use
            </Link>{" "}
            and to CEDA processing my details to run the innovation programme, as set out in the{" "}
            <Link href="/pages/privacy" className="underline" target="_blank">
              privacy notice
            </Link>{" "}
            (version <span className="mono">{TERMS_VERSION}</span>).
          </span>
        </label>
        {e.consent && (
          <p id="f-consent-error" className="field-error">
            {e.consent}
          </p>
        )}
      </div>
      <label className="flex items-start gap-3 text-[0.95rem]">
        <input type="checkbox" name="newChallenges" defaultChecked={v.newChallenges === "on"} className="mt-1 size-5 shrink-0 accent-[var(--primary)]" />
        <span>
          Email me when CEDA posts a new challenge.{" "}
          <span className="text-muted">You can change this any time in your account.</span>
        </span>
      </label>
      <SubmitButton pending={pending} pendingText="Creating your account…">
        Create account
      </SubmitButton>
    </form>
  );
}

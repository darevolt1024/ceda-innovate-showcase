"use client";
import { useActionState, useState, useTransition } from "react";
import { startTotpEnrolment, verifyTotp, type EnrolmentState } from "@/app/auth/actions";
import type { FormState } from "./schemas";
import { CodeField, FormMessage, SubmitButton } from "./form-parts";

/** Groups a TOTP secret into blocks of four so it is easier to type: "JBSW Y3DP ...". */
function groupSecret(secret: string) {
  return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

/** First-time set-up: show a QR code and the secret, then confirm with a code from the app. */
export function MfaEnrol({ next }: { next: string }) {
  const [enrolment, setEnrolment] = useState<EnrolmentState | null>(null);
  const [starting, startTransition] = useTransition();
  const [state, action, pending] = useActionState<FormState, FormData>(verifyTotp, {});

  function begin() {
    startTransition(async () => setEnrolment(await startTotpEnrolment()));
  }

  if (!enrolment?.factorId) {
    return (
      <div className="grid gap-5">
        <FormMessage message={enrolment?.message} />
        <ol className="grid list-decimal gap-1.5 pl-5 text-[0.95rem]">
          <li>Install an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.</li>
          <li>Scan the QR code we show you next.</li>
          <li>Type the 6-digit code the app shows.</li>
        </ol>
        <button type="button" className="btn btn-primary w-full" onClick={begin} disabled={starting}>
          {starting ? "Preparing…" : "Show my QR code"}
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage message={state.message} />
      <input type="hidden" name="factorId" value={enrolment.factorId} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="enrolling" value="1" />
      <div className="flex flex-col items-center gap-4 rounded-[6px] border border-border p-4 sm:flex-row sm:items-start">
        {/* Supabase returns the QR code as an SVG data URL. White pad keeps it scannable in dark mode. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={enrolment.qrCode}
          alt="QR code to add CEDA Innovate to your authenticator app"
          width={160}
          height={160}
          className="size-40 shrink-0 rounded-[4px] bg-white p-2"
        />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Scan this with your authenticator app.</p>
          <p className="mt-2 text-muted">Can’t scan? Choose “enter a setup key” in the app and type:</p>
          <p className="mono mt-1 break-all text-[0.95rem]" aria-label={`Setup key: ${enrolment.secret?.split("").join(" ")}`}>
            {groupSecret(enrolment.secret ?? "")}
          </p>
        </div>
      </div>
      <CodeField label="6-digit code from the app" error={state.fieldErrors?.code} />
      <SubmitButton pending={pending} pendingText="Checking…">
        Turn on and continue
      </SubmitButton>
    </form>
  );
}

/** Later sign-ins: just ask for the current code. */
export function MfaChallenge({ factorId, next }: { factorId: string; next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyTotp, {});
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage message={state.message} />
      <input type="hidden" name="factorId" value={factorId} />
      <input type="hidden" name="next" value={next} />
      <CodeField
        label="6-digit code from your authenticator app"
        error={state.fieldErrors?.code}
        help="Open the app and type the code shown for CEDA Innovate."
      />
      <SubmitButton pending={pending} pendingText="Checking…">
        Verify and continue
      </SubmitButton>
    </form>
  );
}

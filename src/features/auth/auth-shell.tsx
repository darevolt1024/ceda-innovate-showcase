import Link from "next/link";
import type { ReactNode } from "react";

const REGISTER_STEPS = ["Your details", "Confirm your email", "Protect your account"];

/** The register -> verify -> (staff) MFA progress bar. `current` is 1, 2 or 3. */
export function StepIndicator({ current }: { current: 1 | 2 | 3 }) {
  return (
    <div className="mb-6">
      <ol className="flex gap-1.5" aria-label="Account set-up progress">
        {REGISTER_STEPS.map((label, i) => {
          const n = i + 1;
          return (
            <li key={label} className="flex-1" aria-current={n === current ? "step" : undefined}>
              <span className={`block h-1 rounded-[2px] ${n <= current ? "bg-text" : "bg-active"}`} aria-hidden="true" />
              <span className="sr-only">
                Step {n} of 3: {label}
                {n < current ? " (done)" : n === current ? " (current)" : ""}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm text-muted">
        Step {current} of 3 · {REGISTER_STEPS[current - 1]}
      </p>
    </div>
  );
}

/** Narrow centred card used by every sign-in, register and password screen. */
export function AuthShell({
  title,
  intro,
  step,
  children,
  footer,
}: {
  title: string;
  intro?: ReactNode;
  step?: 1 | 2 | 3;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="px-4 py-10 md:py-16">
      <div className="mx-auto w-full max-w-[440px]">
        <p className="mb-5 text-sm">
          <Link href="/" className="text-muted underline-offset-4 hover:underline">
            Back to CEDA Innovate
          </Link>
        </p>
        <div className="card p-6 md:p-8">
          {step && <StepIndicator current={step} />}
          <h1 className="text-[1.75rem]">{title}</h1>
          {intro && <div className="mt-2 text-muted">{intro}</div>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  );
}

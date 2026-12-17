import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { ChangePasswordForm, RemoveFactorForm, SignOutOthersForm } from "@/features/auth/security-forms";

export const metadata: Metadata = { title: "Account security" };

export default async function SecurityPage() {
  const session = await requireUser("/portal/account/security");
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const authenticators = (factors?.totp ?? []).filter((f) => f.status === "verified");

  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto grid max-w-2xl gap-6">
        <div>
          <p className="text-sm">
            <Link href="/portal" className="text-muted underline-offset-4 hover:underline">
              My ideas
            </Link>
          </p>
          <h1 className="mt-2 text-[1.9rem]">Account security</h1>
          <p className="mt-1 text-muted">
            Signed in as <strong className="text-text">{session.email}</strong>
            {session.aal === "aal2" ? " with your authenticator app." : "."}
          </p>
        </div>

        <section className="card p-5 md:p-6" aria-labelledby="pw-h">
          <h2 id="pw-h" className="text-[1.2rem]">Password</h2>
          <p className="mt-1 mb-5 text-[0.95rem] text-muted">Changing it keeps you signed in here. To be safe, also sign out of other devices below.</p>
          <ChangePasswordForm />
        </section>

        <section className="card p-5 md:p-6" aria-labelledby="mfa-h">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mfa-h" className="text-[1.2rem]">Authenticator app</h2>
            {authenticators.length > 0 ? <span className="chip chip-pos">On</span> : <span className="chip chip-warn">Off</span>}
          </div>
          {authenticators.length === 0 ? (
            <div className="mt-2 grid gap-4">
              <p className="text-[0.95rem] text-muted">
                {session.hasStaffRole
                  ? "Your staff role needs an authenticator app. Set one up to open staff pages."
                  : "Add a second step when you sign in, so nobody else can open your ideas even if they learn your password."}
              </p>
              <div>
                <Link href="/auth/mfa?next=/portal/account/security" className="btn btn-primary">
                  Set up an authenticator app
                </Link>
              </div>
            </div>
          ) : (
            <ul className="mt-4 grid gap-3">
              {authenticators.map((f) => (
                <li key={f.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-rule pt-3">
                  <div>
                    <p className="font-semibold">{f.friendly_name || "Authenticator app"}</p>
                    <p className="text-sm text-muted">Added {formatDate(f.created_at)}</p>
                  </div>
                  <RemoveFactorForm factorId={f.id} name={f.friendly_name || "Authenticator app"} />
                </li>
              ))}
            </ul>
          )}
          {authenticators.length > 0 && session.hasStaffRole && (
            <p className="mt-4 text-sm text-muted">Staff accounts need an authenticator. If you remove this one, add a new one before you next open staff pages.</p>
          )}
        </section>

        <section className="card p-5 md:p-6" aria-labelledby="sess-h">
          <h2 id="sess-h" className="text-[1.2rem]">Other devices</h2>
          <p className="mt-1 mb-5 text-[0.95rem] text-muted">
            Signed in on a shared or lost device? This signs you out everywhere except this browser.
          </p>
          <SignOutOthersForm />
        </section>
      </div>
    </div>
  );
}

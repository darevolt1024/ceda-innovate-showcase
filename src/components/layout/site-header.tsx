import Link from "next/link";
import { getSession, hasRole } from "@/lib/auth";
import { Logo } from "./logo";
import { SignOutButton } from "./sign-out-button";

export async function SiteHeader() {
  const s = await getSession();
  const signedIn = !!s && !s.isAnonymous;
  const nav = [
    { href: "/challenges", label: "Challenges", icon: "M4 5h16M4 12h16M4 19h10" },
    { href: "/dashboard", label: "Dashboard", icon: "M5 20V10M12 20V4M19 20v-7" },
    { href: "/awards", label: "Awards", icon: "M12 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-3 0-1 6 4-2 4 2-1-6" },
    { href: "/faq", label: "Help", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.5-11.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14m0 3h.01" },
  ];
  return (
    <header className="border-b border-border bg-surface">
      <div className="brand-band" aria-hidden="true" />
      <div className="container-page flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2">
        <Logo />
        <nav aria-label="Main" className="order-3 flex w-full gap-1 overflow-x-auto text-[0.95rem] md:order-none md:w-auto">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="inline-flex min-h-11 items-center gap-2 rounded-[6px] px-3 py-2 font-medium text-text no-underline hover:bg-raised">
              <NavIcon d={n.icon} />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {signedIn ? (
            <>
              {s.hasStaffRole && <Link href="/staff" className="btn btn-ghost btn-sm">Staff</Link>}
              {hasRole(s, "branch_officer") && <Link href="/branch" className="btn btn-ghost btn-sm">Branch</Link>}
              <Link href="/portal" className="btn btn-secondary btn-sm">My ideas</Link>
              <Link href="/portal/account" className="btn btn-ghost btn-sm">
                <NavIcon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />
                Account
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/auth/sign-in" className="btn btn-ghost btn-sm">Sign in</Link>
              <Link href="/auth/register" className="btn btn-primary btn-sm">Register</Link>
            </>
          )}
        </div>
      </div>
      {signedIn && s.isDemoAccount && (
        <p className="border-t border-border bg-info-tint px-4 py-1.5 text-center text-sm text-info-ink">
          Shared demo account. Two-step sign-in is off and the password is locked for this account only; real staff accounts must use an authenticator app.
        </p>
      )}
    </header>
  );
}

/** A small line icon that sits next to a text label. Decorative only. */
function NavIcon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-muted">
      <path d={d} />
    </svg>
  );
}

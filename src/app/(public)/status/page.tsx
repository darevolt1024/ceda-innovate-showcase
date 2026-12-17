import Link from "next/link";
import { connection } from "next/server";
import { formatDate } from "@/lib/format";
import { checkHealth } from "@/lib/health";
import { PageHead } from "@/features/public/page-head";

export const metadata = { title: "Service status and hosting" };

const COSTS: { service: string; what: string; usd: number; note?: string }[] = [
  { service: "Vercel Pro", what: "Web hosting; functions run in Dublin (dub1)", usd: 20 },
  { service: "Supabase Pro", what: "Postgres database, file storage, sign-in and chat; Ireland (eu-west-1). Includes 8 GB of database and 100 GB of file storage; extra storage is billed per GB at Supabase list price. The service uses under 1 GB, so storage adds nothing today", usd: 25 },
  { service: "Claude API", what: "AI helper; a hard spending cap is set on the key", usd: 20, note: "capped" },
  { service: "Resend", what: "Email delivery, free tier", usd: 0 },
];
const TOTAL_USD = COSTS.reduce((sum, c) => sum + c.usd, 0);

export default async function StatusPage() {
  await connection(); // measure on every request, never at build time
  // Checked in-process: fetching our own URL failed on Vercel (deployment URL is protected).
  const health = await checkHealth();
  const dbUp = health.status === "ok";

  return (
    <>
      <PageHead title="Service status and hosting" intro="Where CEDA Innovate runs, what it costs each month, and a live check of the service right now." />
      <div className="container-page space-y-12 py-10">
        <section aria-labelledby="live-h">
          <h2 id="live-h" className="text-xl">Live check</h2>
          <p className="mt-1 text-sm text-muted">Measured when this page loaded. Refresh to check again.</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="card p-4">
              <dt className="text-sm text-muted">App</dt>
              <dd className="mt-2"><span className="chip chip-pos">Running</span></dd>
            </div>
            <div className="card p-4">
              <dt className="text-sm text-muted">Database</dt>
              <dd className="mt-2">
                {dbUp ? <span className="chip chip-pos">Running</span> : <span className="chip chip-neg">Slow or unavailable</span>}
              </dd>
            </div>
            <div className="card p-4">
              <dt className="text-sm text-muted">Database round trip</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{health.db_ms != null ? `${health.db_ms} ms` : "Not measured"}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-muted">
            Checked {formatDate(health.time, true)} Gaborone time from region <span className="mono">{health.region}</span>.
            {health.region === "local" && " This is the local development build, so these times are not what users in Gaborone will see."}
          </p>
          {!dbUp && (
            <p className="notice notice-neg mt-4">The database didn&apos;t answer. If this keeps happening, report it through <Link href="/support" className="underline">support</Link>.</p>
          )}
        </section>

        <section aria-labelledby="host-h" className="grid gap-5 md:grid-cols-2">
          <div className="card p-5">
            <h2 id="host-h" className="text-lg">Where it runs</h2>
            <dl className="mt-3 space-y-3 text-[0.95rem]">
              <div><dt className="text-sm text-muted">Web app</dt><dd>Vercel, functions pinned to Dublin (<span className="mono">dub1</span>)</dd></div>
              <div><dt className="text-sm text-muted">Database and files</dt><dd>Supabase Postgres, Ireland (<span className="mono">eu-west-1</span>)</dd></div>
              <div><dt className="text-sm text-muted">Data region</dt><dd>Ireland (EU)</dd></div>
              <div><dt className="text-sm text-muted">Why there</dt><dd>There is no African region yet. The app and database sit side by side, so each page needs one long trip from Gaborone, not many.</dd></div>
            </dl>
          </div>
          <div className="card p-5">
            <h2 className="text-lg">Data protection and backups</h2>
            <p className="mt-3 text-[0.95rem]">
              Storing data in Ireland is a cross-border transfer under Botswana&apos;s Data Protection Act. CEDA protects these transfers with contracts, encryption and strict access controls, as the Act requires.
            </p>
            <p className="mt-3 text-[0.95rem]">
              Supabase takes a backup of the database every day. Files and data are encrypted in transit and at rest.
            </p>
            <p className="mt-3 text-sm"><Link href="/pages/privacy" className="underline">Privacy notice</Link></p>
          </div>
        </section>

        <section aria-labelledby="cost-h">
          <h2 id="cost-h" className="text-xl">Monthly running cost</h2>
          <div className="card mt-4 overflow-x-auto">
            <table className="table min-w-[30rem]">
              <caption className="sr-only">Monthly running cost by service in US dollars</caption>
              <thead><tr><th scope="col">Service</th><th scope="col">What it does</th><th scope="col" className="!text-right">US$ a month</th></tr></thead>
              <tbody>
                {COSTS.map((c) => (
                  <tr key={c.service}>
                    <td className="font-semibold">{c.service}</td>
                    <td>{c.what}</td>
                    <td className="text-right tabular-nums">{c.usd === 0 ? "Free" : `${c.usd}${c.note ? ` (${c.note})` : ""}`}</td>
                  </tr>
                ))}
                <tr>
                  <td className="font-semibold">Total</td>
                  <td>About BWP 900 a month at today&apos;s rate</td>
                  <td className="text-right font-semibold tabular-nums">about {TOTAL_USD}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">
            List prices checked 21 Nov 2026. A free database plan pauses when idle, which would break 24/7 service, so production uses the Pro plans.
          </p>
        </section>

        <section aria-labelledby="support-h">
          <h2 id="support-h" className="text-xl">Support hours</h2>
          <p className="mt-2 max-w-2xl">
            Live chat is open Monday to Friday, 09:00 to 16:00 Gaborone time. The portal itself runs 24 hours a day, and faults are handled around the clock. <Link href="/support" className="underline">Response times</Link>
          </p>
        </section>
      </div>
    </>
  );
}

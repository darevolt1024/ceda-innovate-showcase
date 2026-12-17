import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ChallengeCard } from "@/features/public/challenge-card";
import { openChallenges } from "@/features/public/challenges";
import { countText, getPublicStats } from "@/features/public/stats";
import { viaRegister } from "@/features/auth/schemas";
import { SampleNote } from "@/features/public/page-head";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: { absolute: "CEDA Innovate: bring your idea to CEDA" } };

const STEPS = [
  { name: "Submission", text: "Describe the problem, your idea and its impact. You get a receipt the moment you submit.", time: "Your pace" },
  { name: "Review", text: "At least two evaluators score it on CEDA's six criteria, without seeing your name.", time: "Typically 10 to 15 working days" },
  { name: "Feedback", text: "Evaluators can ask questions. You answer and resubmit, and your idea keeps its place.", time: "Up to 30 days to reply" },
  { name: "Approval", text: "The committee decides and confirms your next step in CEDA's products, a referral or a branch pilot.", time: "At the next committee sitting" },
  { name: "Award", text: "Results are tracked. Ideas that deliver are recognised publicly, with your permission.", time: "Announced quarterly" },
];

type Track = { key: string; label: string; tagline: string; measures: string[] };

export default async function Home() {
  const supabase = await createClient();
  const [challenges, stats, { data: trackRows }] = await Promise.all([
    openChallenges(),
    getPublicStats(),
    supabase.from("tracks").select("key,label,tagline,measures"),
  ]);
  const newIdea = viaRegister("/portal/ideas/new", await isSignedIn());
  const tracks = (trackRows ?? []) as unknown as Track[];
  // Citizen track first, then staff, so the order never depends on the database.
  const ordered = ["citizen", "staff"].map((k) => tracks.find((t) => t.key === k)).filter((t): t is Track => !!t);

  return (
    <>
      <section className="bg-surface">
        <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr] md:py-20">
          <div>
            <h1 className="text-4xl md:text-5xl">Bring your idea to CEDA</h1>
            <p className="mt-4 max-w-xl text-lg text-muted">
              Citizens and CEDA staff submit ideas here, follow every step of the review, and get a clear next step in CEDA&apos;s own products when an idea is approved.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={newIdea} className="btn btn-primary">Submit an idea</Link>
              <Link href="/challenges" className="btn btn-secondary">See open challenges</Link>
            </div>
          </div>

          <aside aria-labelledby="numbers-h" className="card self-start p-5">
            <h2 id="numbers-h" className="text-lg">Ideas so far</h2>
            {stats ? (
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
                <Figure label="Ideas submitted" value={countText(stats.total)} />
                <Figure label="Ideas awarded" value={String(stats.awarded)} />
                <Figure label="Open challenges" value={String(stats.open_challenges)} />
                <Figure label="Median days to a decision" value={stats.median_days_to_decision === null ? "Not yet" : String(stats.median_days_to_decision)} />
              </dl>
            ) : (
              <p className="mt-3 text-sm text-muted">We can&apos;t load the figures right now. Try again in a minute.</p>
            )}
            <p className="mt-5 text-sm text-muted">
              Groups under 5 show as &quot;fewer than 5&quot;. <Link href="/dashboard" className="text-text underline">Full dashboard</Link>
            </p>
            <SampleNote className="mt-2 text-sm text-muted" />
          </aside>
        </div>
        <div className="brand-band" aria-hidden="true" />
      </section>

      <section aria-labelledby="tracks-h" className="container-page py-14">
        <h2 id="tracks-h" className="text-2xl">Two ways in</h2>
        <p className="mt-2 max-w-2xl text-muted">Each track is measured in the way that matters for it.</p>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {ordered.map((t) => (
            <article key={t.key} className="card flex flex-col p-6">
              <h3 className="text-xl">{t.label}</h3>
              <p className="mt-1 text-muted">{t.tagline}</p>
              <p className="mt-4 text-sm font-semibold">What we measure</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {t.measures.map((m) => <li key={m} className="chip">{m}</li>)}
              </ul>
              <p className="mt-4 text-[0.95rem]">
                {t.key === "citizen"
                  ? "Business and community ideas, technical or not. Approved ideas get a next step in a CEDA product or a referral to a partner."
                  : "Ideas that make CEDA's own work faster, simpler or cheaper. They go to the department that owns the process and are tested at one branch first."}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="challenges-h" className="border-y border-border bg-surface">
        <div className="container-page py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="challenges-h" className="text-2xl">Open challenges</h2>
              <p className="mt-2 max-w-2xl text-muted">CEDA asks for ideas on specific priorities, for a set time. Answer one, or submit an open idea at any time.</p>
            </div>
            <Link href="/challenges" className="btn btn-secondary btn-sm">All challenges</Link>
          </div>
          {challenges.length > 0 ? (
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {challenges.map((c) => <ChallengeCard key={c.id} c={c} />)}
            </div>
          ) : (
            <p className="mt-6">There are no open challenges right now. <Link href={newIdea} className="underline">Submit an open idea</Link>.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="how-h" className="container-page py-14">
        <h2 id="how-h" className="text-2xl">How an idea moves through CEDA</h2>
        <p className="mt-2 max-w-2xl text-muted">Five stages, the same for everyone. You get an alert at each one, and you can see who acted and when.</p>
        <ol className="mt-8 grid gap-5 md:grid-cols-5">
          {STEPS.map((s, i) => (
            <li key={s.name} className="border-t-2 border-primary pt-4">
              <p className="mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-1 text-lg">{s.name}</h3>
              <p className="mt-2 text-[0.95rem]">{s.text}</p>
              <p className="mt-2 text-sm text-muted">{s.time}</p>
            </li>
          ))}
        </ol>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          <div className="card p-6">
            <h3 className="text-lg">Your next step in CEDA&apos;s products</h3>
            <p className="mt-2">
              When an idea is approved, the portal suggests a next step and the committee confirms it: for example Mabogo Dinku, a CEDA loan, Training and Mentoring, an LEA referral, or a pilot at a branch for staff ideas.
            </p>
            <p className="mt-2 text-sm text-muted">A next step is not a funding approval. CEDA&apos;s normal application and checks still apply.</p>
          </div>
          <div className="card p-6">
            <h3 className="text-lg">A receipt for every submission</h3>
            <p className="mt-2">
              The moment you submit, you get a receipt with a timestamp and a fingerprint (SHA-256) of exactly what you sent. Anyone can check it is genuine.
            </p>
            <p className="mt-2 text-sm"><Link href="/receipt" className="underline">Check a receipt</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`mt-1 font-display font-semibold tabular-nums ${value.length > 6 ? "text-base" : "text-3xl"}`}>{value}</dd>
    </div>
  );
}

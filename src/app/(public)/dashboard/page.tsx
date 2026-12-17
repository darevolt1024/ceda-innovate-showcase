import Link from "next/link";
import { formatDate } from "@/lib/format";
import { BarChart } from "@/features/public/bar-chart";
import { PageHead, SampleNote } from "@/features/public/page-head";
import { countText, getPublicStats, PUBLIC_STAGES, stageCount } from "@/features/public/stats";

export const metadata = { title: "Public dashboard" };

export default async function DashboardPage() {
  const stats = await getPublicStats();

  if (!stats) {
    return (
      <>
        <PageHead title="Public dashboard" />
        <div className="container-page py-10">
          <p className="notice-neg notice">We can&apos;t load the figures right now. Refresh the page in a minute, or check the <Link href="/status" className="underline">service status</Link>.</p>
        </div>
      </>
    );
  }

  const trackKeys = ["citizen", "staff"].filter((k) => stats.tracks[k]);

  return (
    <>
      <PageHead
        title="Public dashboard"
        intro={"Counts only. No idea's content is shown here, and any group smaller than 5 shows as \u201Cfewer than 5\u201D so no one can be identified."}
      >
        <SampleNote className="notice mt-6 max-w-2xl" />
      </PageHead>

      <div className="container-page space-y-10 py-10">
        <section aria-labelledby="headline-h">
          <h2 id="headline-h" className="sr-only">Headline figures</h2>
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Tile label="Ideas submitted" value={countText(stats.total)} />
            <Tile label="Ideas awarded" value={String(stats.awarded)} />
            <Tile label="Open challenges" value={String(stats.open_challenges)} />
            <Tile
              label="Median days to a decision"
              value={stats.median_days_to_decision === null ? "Not yet" : String(stats.median_days_to_decision)}
            />
          </dl>
        </section>

        <section aria-labelledby="track-h" className="card p-6">
          <h2 id="track-h" className="text-xl">Ideas by track</h2>
          <p className="mt-1 text-sm text-muted">Submitted ideas, not counting drafts.</p>
          <div className="mt-5">
            <BarChart
              label="Ideas by track"
              bars={trackKeys.map((k) => ({ label: stats.tracks[k].label, value: stats.tracks[k].total }))}
            />
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          {trackKeys.map((k) => {
            const t = stats.tracks[k];
            const closed = stageCount(t, "Closed");
            return (
              <section key={k} aria-labelledby={`stage-${k}`} className="card p-6">
                <h2 id={`stage-${k}`} className="text-xl">{t.label}: where ideas are now</h2>
                <div className="mt-5">
                  <BarChart
                    label={`${t.label} ideas by stage`}
                    bars={PUBLIC_STAGES.map((s) => ({ label: s, value: stageCount(t, s) }))}
                  />
                </div>
                <p className="mt-4 text-sm text-muted">
                  Closed (declined or withdrawn): {countText(closed)}.
                </p>
              </section>
            );
          })}
        </div>

        <div className="space-y-1">
          <p className="text-sm text-muted">Generated {formatDate(stats.generated_at, true)} Gaborone time.</p>
        </div>
      </div>
    </>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`mt-1 font-display font-semibold tabular-nums ${value.length > 6 ? "text-lg" : "text-3xl"}`}>{value}</dd>
    </div>
  );
}

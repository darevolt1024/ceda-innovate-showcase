import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { BarChart } from "@/features/public/bar-chart";
import { formatSeconds, loadChatAnalytics } from "@/features/chat/analytics";

export const metadata: Metadata = { title: "Chat analytics" };

export default async function ChatAnalyticsPage() {
  await requireRole(["chat_agent", "admin"], "/staff/chat/analytics");
  const a = await loadChatAnalytics();

  const tiles = [
    { label: "Live chats", value: String(a.totalLive), note: "last 30 days" },
    { label: "Median wait", value: formatSeconds(a.medianWaitSeconds), note: "from opening to a consultant joining" },
    { label: "Median chat length", value: formatSeconds(a.medianDurationSeconds), note: "from joining to the end" },
    {
      label: "Average rating",
      value: a.ratingAverage === null ? "No ratings yet" : `${a.ratingAverage.toFixed(1)} of 5`,
      note: `${a.ratingCount} ${a.ratingCount === 1 ? "rating" : "ratings"}`,
    },
    { label: "Messages left after hours", value: String(a.ticketsAfterHours), note: `of ${a.ticketsTotal} messages left in total` },
  ];

  return (
    <>
      <StaffNav current="/staff/chat" />
      <div className="container-page py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl">Chat analytics</h1>
            <p className="mt-1 text-muted">The last 30 days, in Gaborone time.</p>
          </div>
          <Link href="/staff/chat" className="btn btn-secondary btn-sm">Back to the chat console</Link>
        </div>

        <p className="notice mb-6" role="note">
          These figures include sample and test chats. They are not real CEDA figures.
        </p>

        <section aria-labelledby="h-summary" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <h2 id="h-summary" className="sr-only">Summary</h2>
          {tiles.map((t) => (
            <div key={t.label} className="card p-4">
              <p className="text-sm text-muted">{t.label}</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{t.value}</p>
              <p className="text-sm text-muted">{t.note}</p>
            </div>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="h-days" className="card p-5 lg:row-span-2">
            <h2 id="h-days" className="mb-4 text-lg">Chats by day</h2>
            {a.totalLive === 0 ? (
              <p className="text-muted">No live chats in the last 30 days.</p>
            ) : (
              <BarChart bars={a.byDay} label="Live chats per day, last 30 days" />
            )}
          </section>

          <section aria-labelledby="h-agents" className="card p-5">
            <h2 id="h-agents" className="mb-4 text-lg">Chats per consultant</h2>
            {a.perAgent.length === 0 ? (
              <p className="text-muted">No consultant has accepted a chat yet.</p>
            ) : (
              <BarChart bars={a.perAgent} label="Chats accepted per consultant" />
            )}
          </section>

          <section aria-labelledby="h-hours" className="card p-5">
            <h2 id="h-hours" className="mb-4 text-lg">Busiest hours</h2>
            {a.busiestHours.length === 0 ? (
              <p className="text-muted">No live chats in the last 30 days.</p>
            ) : (
              <BarChart bars={a.busiestHours} label="Live chats by hour they started" />
            )}
          </section>
        </div>
      </div>
    </>
  );
}

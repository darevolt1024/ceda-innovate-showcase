import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Chat analytics for the last 30 days, worked out from the conversations table
 * (read as the signed-in agent or admin, so RLS applies). Times are Gaborone time.
 */

type Row = {
  id: string;
  status: string;
  agent_id: string | null;
  opened_at: string;
  accepted_at: string | null;
  closed_at: string | null;
  rating: number | null;
  ticket_email: string | null;
};

export type ChatAnalytics = {
  byDay: { label: string; value: number }[];
  totalLive: number;
  medianWaitSeconds: number | null;
  medianDurationSeconds: number | null;
  perAgent: { label: string; value: number }[];
  ticketsTotal: number;
  ticketsAfterHours: number;
  ratingAverage: number | null;
  ratingCount: number;
  busiestHours: { label: string; value: number }[];
};

const TZ = "Africa/Gaborone";
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short" });
const hourOf = (iso: string) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(new Date(iso))) % 24;
const weekdayOf = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short" }).format(new Date(iso));

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const seconds = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 1000;

export async function loadChatAnalytics(): Promise<ChatAnalytics> {
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [{ data }, { data: holidays }] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, status, agent_id, opened_at, accepted_at, closed_at, rating, ticket_email")
      .gte("opened_at", since.toISOString())
      .order("opened_at"),
    supabase.from("holidays").select("day"),
  ]);
  const rows = (data ?? []) as Row[];
  const holidaySet = new Set((holidays ?? []).map((h) => h.day));

  const live = rows.filter((r) => r.ticket_email === null);
  const tickets = rows.filter((r) => r.ticket_email !== null);

  // Conversations by day, every day of the last 30 shown (zero days included).
  const counts = new Map<string, number>();
  for (const r of live) {
    const k = dayKey.format(new Date(r.opened_at));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const byDay: ChatAnalytics["byDay"] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    byDay.push({ label: dayLabel.format(d), value: counts.get(dayKey.format(d)) ?? 0 });
  }

  const waits = live.filter((r) => r.accepted_at).map((r) => seconds(r.opened_at, r.accepted_at!));
  const durations = live.filter((r) => r.accepted_at && r.closed_at).map((r) => seconds(r.accepted_at!, r.closed_at!));

  // Chats per agent, with names (staff can read other staff profiles).
  const agentCounts = new Map<string, number>();
  for (const r of live) if (r.agent_id && r.accepted_at) agentCounts.set(r.agent_id, (agentCounts.get(r.agent_id) ?? 0) + 1);
  const agentIds = [...agentCounts.keys()];
  const { data: people } = agentIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", agentIds)
    : { data: [] as { id: string; full_name: string }[] };
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.full_name || "Unnamed agent"]));
  const perAgent = agentIds
    .map((id) => ({ label: nameOf.get(id) ?? "Agent", value: agentCounts.get(id) ?? 0 }))
    .sort((a, b) => b.value - a.value);

  // A ticket counts as "after hours" if it was left on a weekend, a public holiday, or outside 09:00-16:00.
  const afterHours = tickets.filter((t) => {
    const wd = weekdayOf(t.opened_at);
    const h = hourOf(t.opened_at);
    return wd === "Sat" || wd === "Sun" || holidaySet.has(dayKey.format(new Date(t.opened_at))) || h < 9 || h >= 16;
  });

  const rated = rows.filter((r) => r.rating !== null).map((r) => r.rating!);

  const hourCounts = new Map<number, number>();
  for (const r of live) hourCounts.set(hourOf(r.opened_at), (hourCounts.get(hourOf(r.opened_at)) ?? 0) + 1);
  const busiestHours = [...hourCounts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([h, value]) => ({ label: `${String(h).padStart(2, "0")}:00 to ${String((h + 1) % 24).padStart(2, "0")}:00`, value }));

  return {
    byDay,
    totalLive: live.length,
    medianWaitSeconds: median(waits),
    medianDurationSeconds: median(durations),
    perAgent,
    ticketsTotal: tickets.length,
    ticketsAfterHours: afterHours.length,
    ratingAverage: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null,
    ratingCount: rated.length,
    busiestHours,
  };
}

/** "1 min 40 s", "under a second" or "No data yet". */
export function formatSeconds(s: number | null): string {
  if (s === null) return "No data yet";
  const total = Math.round(s);
  if (total < 1) return "under a second";
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min ${sec} s`;
  return `${sec} s`;
}

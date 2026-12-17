import "server-only";
import { createClient } from "@/lib/supabase/server";
import { STAGE_LABEL, TRACK_LABEL } from "@/lib/format";

/**
 * Report data for /staff/reports and the CSV export. Both use exactly the same numbers.
 * Everything is read as the signed-in user, so RLS decides what is counted
 * (admins and committee members can see every submitted idea).
 */

export type Cell = string | number | null;
export type ReportTable = {
  key: string;
  title: string;
  columns: string[];
  rows: Cell[][];
  /** Index of the numeric column drawn as a bar on screen. */
  barColumn?: number;
  note?: string;
};

export const REPORT_KEYS = ["participation", "outcomes", "timelines", "challenges", "sectors", "impact"] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

const TRACKS = ["staff", "citizen"] as const;
const OPEN_STAGES = ["submitted", "screening", "evaluation", "adjudication", "feedback", "under_review"];
const APPROVED_STAGES = ["approved", "piloting", "implemented", "awarded"];
const DAY_MS = 86_400_000;
const CHALLENGE_STATUS: Record<string, string> = { draft: "Draft", published: "Published", closed: "Closed" };

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
const oneDecimal = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

/** "2026-03" for a timestamp, in Gaborone time. */
function monthKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Gaborone", year: "numeric", month: "2-digit" }).format(new Date(iso)).slice(0, 7);
}
function monthLabel(key: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-15T00:00:00Z`));
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function loadIdeas(supabase: Supabase) {
  const { data } = await supabase
    .from("ideas")
    .select("id, track_key, challenge_id, stage_key, submitted_at, sector:answers->>sector, jobs_expected:answers->>jobs_expected")
    .not("submitted_at", "is", null)
    .limit(10000);
  return data ?? [];
}

export async function buildReports(supabase: Supabase, opts: { isAdmin: boolean }): Promise<Record<ReportKey, ReportTable> & { innovators: { staff: number | null; citizen: number | null } }> {
  const ideas = await loadIdeas(supabase);
  const ideaById = new Map(ideas.map((i) => [i.id, i]));
  const ideaIds = ideas.map((i) => i.id);

  const [{ data: decisions }, { data: history }, { data: challenges }, { data: milestones }, { data: kpis }] = await Promise.all([
    supabase.from("decisions").select("idea_id, outcome, created_at").order("created_at").limit(10000),
    supabase.from("stage_history").select("idea_id, to_stage, created_at").order("idea_id").order("created_at").limit(50000),
    supabase.from("challenges").select("id, title, track_key, status").order("opens_at", { ascending: false }),
    ideaIds.length ? supabase.from("impact_milestones").select("idea_id, kpi_key, baseline, target, actual, as_of, created_at").limit(10000) : Promise.resolve({ data: [] }),
    supabase.from("kpis").select("key, track_key, label, unit, direction").order("track_key").order("label"),
  ]);

  // Registered innovators: profiles are admin-only, so committee members see "admins only".
  let innovators: { staff: number | null; citizen: number | null } = { staff: null, citizen: null };
  if (opts.isAdmin) {
    const [citizens, staff] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_staff", false),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_staff", true).not("staff_verified_at", "is", null),
    ]);
    innovators = { citizen: citizens.count ?? 0, staff: staff.count ?? 0 };
  }

  // 1. Participation: ideas per month per track (from submitted_at).
  const months = new Map<string, { staff: number; citizen: number }>();
  for (const i of ideas) {
    const k = monthKey(i.submitted_at!);
    const m = months.get(k) ?? { staff: 0, citizen: 0 };
    m[i.track_key as "staff" | "citizen"]++;
    months.set(k, m);
  }
  const monthRows = [...months.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([k, m]) => [monthLabel(k), m.staff, m.citizen, m.staff + m.citizen] as Cell[]);
  const participation: ReportTable = {
    key: "participation", title: "Ideas submitted per month",
    columns: ["Month", TRACK_LABEL.staff, TRACK_LABEL.citizen, "Total"],
    rows: [...monthRows, ["Total", sum(monthRows, 1), sum(monthRows, 2), sum(monthRows, 3)]],
    barColumn: 3,
  };

  // 2. Evaluation outcomes from committee decisions.
  const outcomeCount = { staff: { approve: 0, decline: 0, more_info: 0 }, citizen: { approve: 0, decline: 0, more_info: 0 } };
  for (const d of decisions ?? []) {
    const idea = ideaById.get(d.idea_id);
    if (!idea) continue;
    outcomeCount[idea.track_key as "staff" | "citizen"][d.outcome as "approve" | "decline" | "more_info"]++;
  }
  const rate = (a: number, d: number) => (a + d === 0 ? null : Math.round((a / (a + d)) * 100));
  const outcomeRows: Cell[][] = TRACKS.map((t) => {
    const c = outcomeCount[t];
    return [TRACK_LABEL[t], c.approve, c.decline, c.more_info, rate(c.approve, c.decline)];
  });
  const allA = outcomeCount.staff.approve + outcomeCount.citizen.approve;
  const allD = outcomeCount.staff.decline + outcomeCount.citizen.decline;
  outcomeRows.push(["Both tracks", allA, allD, outcomeCount.staff.more_info + outcomeCount.citizen.more_info, rate(allA, allD)]);
  const outcomes: ReportTable = {
    key: "outcomes", title: "Committee decisions",
    columns: ["Track", "Approved", "Declined", "More information requested", "Approval rate (%)"],
    rows: outcomeRows, barColumn: 4,
    note: "Approval rate = approved ÷ (approved + declined). Requests for more information are not counted as outcomes.",
  };

  // 3. Timelines: median days in each stage, and from submission to first decision.
  const stageDays: Record<string, Record<string, number[]>> = { staff: {}, citizen: {} };
  const rowsByIdea = new Map<string, { to_stage: string; created_at: string }[]>();
  for (const h of history ?? []) {
    if (!ideaById.has(h.idea_id)) continue;
    const list = rowsByIdea.get(h.idea_id) ?? [];
    list.push(h);
    rowsByIdea.set(h.idea_id, list);
  }
  for (const [ideaId, list] of rowsByIdea) {
    const track = ideaById.get(ideaId)!.track_key;
    for (let n = 0; n < list.length - 1; n++) {
      const days = (new Date(list[n + 1].created_at).getTime() - new Date(list[n].created_at).getTime()) / DAY_MS;
      (stageDays[track][list[n].to_stage] ??= []).push(days);
    }
  }
  const TIMED = ["submitted", "screening", "evaluation", "adjudication", "feedback", "under_review", "approved", "piloting"];
  const timelineRows: Cell[][] = TIMED.map((s) => {
    const st = stageDays.staff[s] ?? [], ci = stageDays.citizen[s] ?? [];
    return [STAGE_LABEL[s] ?? s, oneDecimal(median(st)), oneDecimal(median(ci)), oneDecimal(median([...st, ...ci])), st.length + ci.length];
  }).filter((r) => (r[4] as number) > 0);

  const firstDecision = new Map<string, string>();
  for (const d of decisions ?? []) if (d.outcome !== "more_info" && !firstDecision.has(d.idea_id)) firstDecision.set(d.idea_id, d.created_at);
  const toDecision = { staff: [] as number[], citizen: [] as number[] };
  for (const [ideaId, at] of firstDecision) {
    const idea = ideaById.get(ideaId);
    if (!idea?.submitted_at) continue;
    toDecision[idea.track_key as "staff" | "citizen"].push((new Date(at).getTime() - new Date(idea.submitted_at).getTime()) / DAY_MS);
  }
  timelineRows.push([
    "Submission to decision", oneDecimal(median(toDecision.staff)), oneDecimal(median(toDecision.citizen)),
    oneDecimal(median([...toDecision.staff, ...toDecision.citizen])), toDecision.staff.length + toDecision.citizen.length,
  ]);
  const timelines: ReportTable = {
    key: "timelines", title: "Median days per stage",
    columns: ["Stage", `${TRACK_LABEL.staff} (days)`, `${TRACK_LABEL.citizen} (days)`, "Both tracks (days)", "Times measured"],
    rows: timelineRows, barColumn: 3,
    note: "Measured from stage history: the time between entering a stage and leaving it. Stages an idea is still in are not counted yet.",
  };

  // 4. Challenge performance.
  const groups = (list: typeof ideas) => [
    list.length,
    list.filter((i) => OPEN_STAGES.includes(i.stage_key)).length,
    list.filter((i) => APPROVED_STAGES.includes(i.stage_key)).length,
    list.filter((i) => i.stage_key === "declined").length,
  ];
  const challengeRows: Cell[][] = (challenges ?? []).map((c) => [
    c.title, TRACK_LABEL[c.track_key], CHALLENGE_STATUS[c.status] ?? c.status, ...groups(ideas.filter((i) => i.challenge_id === c.id)),
  ]);
  challengeRows.push(["Open ideas (no challenge)", "Both", "–", ...groups(ideas.filter((i) => !i.challenge_id))]);
  const challengeTable: ReportTable = {
    key: "challenges", title: "Ideas per challenge",
    columns: ["Challenge", "Track", "Status", "Ideas", "In progress", "Approved or later", "Declined"],
    rows: challengeRows, barColumn: 3,
  };

  // 5. Citizen ideas by sector, with the jobs applicants expect in two years (as entered, not verified).
  const bySector = new Map<string, typeof ideas>();
  for (const i of ideas.filter((x) => x.track_key === "citizen")) {
    const k = i.sector || "Not given";
    bySector.set(k, [...(bySector.get(k) ?? []), i]);
  }
  const jobs = (list: typeof ideas) => list.reduce((n, i) => n + (Number(i.jobs_expected) || 0), 0);
  const sectorRows: Cell[][] = [...bySector.entries()]
    .sort(([a, x], [b, y]) => (a === "Not given" ? 1 : b === "Not given" ? -1 : y.length - x.length))
    .map(([k, list]) => [k, ...groups(list), jobs(list)]);
  const sectors: ReportTable = {
    key: "sectors", title: "Citizen ideas by sector",
    columns: ["Sector", "Ideas", "In progress", "Approved or later", "Declined", "Jobs expected in two years"],
    rows: sectorRows.length ? [...sectorRows, ["Total", sum(sectorRows, 1), sum(sectorRows, 2), sum(sectorRows, 3), sum(sectorRows, 4), sum(sectorRows, 5)]] : [],
    barColumn: 1,
    note: "Sector and expected jobs are as the applicant entered them. Ideas submitted before the sector question was added show as Not given.",
  };

  // 6. Impact: latest milestone per idea and KPI, added up per KPI.
  const latest = new Map<string, { idea_id: string; kpi_key: string; baseline: number | null; target: number | null; actual: number | null; as_of: string; created_at: string }>();
  for (const m of milestones ?? []) {
    if (!ideaById.has(m.idea_id)) continue;
    const k = `${m.idea_id}|${m.kpi_key}`;
    const prev = latest.get(k);
    if (!prev || m.as_of > prev.as_of || (m.as_of === prev.as_of && m.created_at > prev.created_at)) latest.set(k, m);
  }
  const impactRows: Cell[][] = (kpis ?? []).map((kpi) => {
    const rows = [...latest.values()].filter((m) => m.kpi_key === kpi.key);
    const total = (f: "baseline" | "target" | "actual") => rows.reduce((s, r) => s + Number(r[f] ?? 0), 0);
    // Percentages and turnaround days don't add up across ideas, so show the median instead.
    const additive = ["hours", "BWP", "jobs", "people"].includes(kpi.unit);
    const pick = (f: "baseline" | "target" | "actual") =>
      rows.length === 0 ? null : additive ? total(f) : oneDecimal(median(rows.map((r) => Number(r[f] ?? 0))));
    return [kpi.label, TRACK_LABEL[kpi.track_key], kpi.unit === "BWP" ? "pula" : kpi.unit, additive ? "Total" : "Median", rows.length, pick("baseline"), pick("target"), pick("actual")];
  });
  const impact: ReportTable = {
    key: "impact", title: "Impact by measure",
    columns: ["Measure", "Track", "Unit", "How combined", "Ideas reporting", "Baseline", "Target", "Latest actual"],
    rows: impactRows, barColumn: 7,
    note: "Uses each idea's latest milestone for each measure. Hours, pula, jobs and people are added up; percentages and days use the median.",
  };

  return { participation, outcomes, timelines, challenges: challengeTable, sectors, impact, innovators };
}

function sum(rows: Cell[][], col: number): number {
  return rows.reduce((s, r) => s + Number(r[col] ?? 0), 0);
}

/** CSV with every value quoted, and cells that start like a formula neutralised (CSV injection). */
export function toCsv(table: ReportTable): string {
  const esc = (v: Cell) => {
    let s = v === null ? "" : String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  };
  return [table.columns, ...table.rows].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}

/** True when the reference data is still the demo seed, so screens must say "sample data". */
export async function isSampleData(supabase: Supabase): Promise<boolean> {
  const { data } = await supabase.from("departments").select("is_sample").eq("is_sample", true).limit(1);
  return (data ?? []).length > 0;
}

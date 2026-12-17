import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { AuditRow, type AuditEntry } from "@/features/admin/audit-row";

export const metadata: Metadata = { title: "Audit trail" };

const PAGE_SIZE = 50;
const TABLES = [
  "ideas", "assignments", "scores", "decisions", "pathways", "appeals", "user_roles", "criteria", "pathway_rules",
  "form_fields", "required_documents", "challenges", "cms_pages", "faqs", "regulators", "support_sla", "ai_feature_flags",
  "app_settings", "attachments", "assisted_consents", "impact_milestones", "decline_reasons", "business_hours", "holidays",
  "chat_agents", "kpis", "dsr_requests", "idea_messages",
].sort();

type Filters = { action?: string; table?: string; actor?: string; idea?: string; from?: string; to?: string; page?: string };

const clean = (v: string | undefined, max = 80) => (v ?? "").replace(/[,()*%\\:"']/g, " ").trim().slice(0, max);
const isDate = (v: string | undefined) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function AuditPage({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireRole(["admin"], "/staff/audit");
  const sp = await searchParams;
  const f = {
    action: clean(sp.action, 60), table: TABLES.includes(sp.table ?? "") ? sp.table! : "",
    actor: clean(sp.actor), idea: clean(sp.idea, 40),
    from: isDate(sp.from) ? sp.from! : "", to: isDate(sp.to) ? sp.to! : "",
  };
  const page = Math.max(1, Math.min(10000, Number.parseInt(sp.page ?? "1", 10) || 1));
  const supabase = await createClient();

  // Turn "who" and "idea" text into ids first.
  let actorIds: string[] | null = null;
  if (f.actor) {
    const { data } = await supabase.from("profiles").select("id").or(`full_name.ilike.%${f.actor}%,email.ilike.%${f.actor}%`).limit(100);
    actorIds = (data ?? []).map((p) => p.id);
  }
  let ideaIds: string[] | null = null;
  if (f.idea) {
    const { data } = await supabase.from("ideas").select("id").ilike("ref", `%${f.idea}%`).limit(100);
    ideaIds = (data ?? []).map((i) => i.id);
  }

  let entries: AuditEntry[] = [];
  let total = 0;
  let loadError: string | null = null;
  const nothingCanMatch = (actorIds !== null && actorIds.length === 0) || (ideaIds !== null && ideaIds.length === 0);
  if (!nothingCanMatch) {
    let q = supabase.from("audit_log")
      .select("id, at, actor_id, action, table_name, row_id, idea_id, old_data, new_data", { count: "exact" })
      .order("at", { ascending: false }).order("id", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    if (f.action) q = q.ilike("action", `%${f.action}%`);
    if (f.table) q = q.eq("table_name", f.table);
    if (actorIds) q = q.in("actor_id", actorIds);
    if (ideaIds) q = q.in("idea_id", ideaIds);
    // Dates are Gaborone days (UTC+2).
    if (f.from) q = q.gte("at", new Date(`${f.from}T00:00:00+02:00`).toISOString());
    if (f.to) q = q.lt("at", new Date(new Date(`${f.to}T00:00:00+02:00`).getTime() + 86_400_000).toISOString());
    const { data, count, error } = await q;
    entries = (data ?? []) as AuditEntry[];
    total = count ?? 0;
    loadError = error?.message ?? null;
  }

  // Names and refs for the rows on this page only.
  const people = [...new Set(entries.map((e) => e.actor_id).filter((x): x is string => !!x))];
  const ideasOnPage = [...new Set(entries.map((e) => e.idea_id).filter((x): x is string => !!x))];
  const [{ data: names }, { data: refs }, { data: aiRows }] = await Promise.all([
    people.length ? supabase.from("profiles").select("id, full_name, email").in("id", people) : Promise.resolve({ data: [] }),
    ideasOnPage.length ? supabase.from("ideas").select("id, ref").in("id", ideasOnPage) : Promise.resolve({ data: [] }),
    supabase.from("ai_usage_log").select("feature, outcome, redactions")
      .gte("created_at", daysAgoIso(30)).limit(20000),
  ]);
  const nameOf = new Map((names ?? []).map((p) => [p.id, p.full_name || p.email || "Unknown person"]));
  const refOf = new Map((refs ?? []).map((i) => [i.id, i.ref]));

  // AI usage summary: counts by feature and outcome over the last 30 days.
  const ai = new Map<string, { total: number; redactions: number; outcomes: Map<string, number> }>();
  for (const r of aiRows ?? []) {
    const row = ai.get(r.feature) ?? { total: 0, redactions: 0, outcomes: new Map() };
    row.total++;
    row.redactions += r.redactions ?? 0;
    row.outcomes.set(r.outcome, (row.outcomes.get(r.outcome) ?? 0) + 1);
    ai.set(r.feature, row);
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => v && params.set(k, v));
    params.set("page", String(p));
    return `/staff/audit?${params.toString()}`;
  };
  const filtered = Object.values(f).some(Boolean);

  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/audit" />
      <PageTitle title="Audit trail" intro="Every change to ideas, scores, decisions, roles and configuration is recorded by database triggers, with who did it and what changed." />
      <p className="notice notice-info mb-6">
        The log is append-only. A database trigger refuses every edit or delete, so nobody, including admins, can change what&apos;s recorded here.
      </p>

      <form method="get" className="card mb-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Filter the audit trail">
        <div>
          <label htmlFor="a-action" className="field-label">Action</label>
          <input id="a-action" name="action" defaultValue={f.action} className="input" list="a-actions" aria-describedby="a-action-help" />
          <datalist id="a-actions">
            {["insert", "update", "delete", "transition_refused", "idea_viewed_by_admin", "report_exported"].map((a) => <option key={a} value={a} />)}
          </datalist>
          <p id="a-action-help" className="field-help">For example update, delete or refused.</p>
        </div>
        <div>
          <label htmlFor="a-table" className="field-label">Table</label>
          <select id="a-table" name="table" defaultValue={f.table} className="input">
            <option value="">Any table</option>
            {TABLES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="a-actor" className="field-label">Who (name or email)</label>
          <input id="a-actor" name="actor" defaultValue={f.actor} className="input" />
        </div>
        <div>
          <label htmlFor="a-idea" className="field-label">Idea reference</label>
          <input id="a-idea" name="idea" defaultValue={f.idea} className="input mono" placeholder="CEDA-IN-2026-0101" />
        </div>
        <div>
          <label htmlFor="a-from" className="field-label">From</label>
          <input id="a-from" name="from" type="date" defaultValue={f.from} className="input" />
        </div>
        <div>
          <label htmlFor="a-to" className="field-label">To</label>
          <input id="a-to" name="to" type="date" defaultValue={f.to} className="input" />
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className="btn btn-primary">Apply filters</button>
          {filtered && <Link href="/staff/audit" className="btn btn-ghost">Clear filters</Link>}
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="card min-w-0 p-4" aria-labelledby="h-log">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="h-log" className="text-lg">Entries</h2>
            <p className="text-sm text-muted" role="status">
              {total === 0 ? "No entries" : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}`}
            </p>
          </div>
          {loadError && <p className="notice notice-neg mt-3" role="alert">We couldn&apos;t load the audit trail: {loadError}</p>}
          {entries.length === 0 && !loadError ? (
            <div className="mt-3">
              <p>No entries match these filters.</p>
              {filtered && <Link href="/staff/audit" className="btn btn-secondary mt-3">Clear filters</Link>}
            </div>
          ) : (
            <ul className="mt-2">
              {entries.map((e) => (
                <AuditRow key={e.id} entry={e} actor={e.actor_id ? nameOf.get(e.actor_id) ?? "Unknown person" : "System"}
                  ideaRef={e.idea_id ? refOf.get(e.idea_id) : undefined} />
              ))}
            </ul>
          )}
          {pages > 1 && (
            <nav aria-label="Audit pages" className="mt-4 flex flex-wrap items-center justify-between gap-2">
              {page > 1 ? <Link href={pageHref(page - 1)} className="btn btn-secondary btn-sm">Newer</Link> : <span />}
              <span className="text-sm text-muted">Page {page} of {pages}</span>
              {page < pages ? <Link href={pageHref(page + 1)} className="btn btn-secondary btn-sm">Older</Link> : <span />}
            </nav>
          )}
        </section>

        <aside className="grid content-start gap-6">
          <section className="card p-4" aria-labelledby="h-ai">
            <h2 id="h-ai" className="text-lg">AI use, last 30 days</h2>
            <p className="mt-1 text-sm text-muted">From the AI usage log: hashes and counts only, never prompts.</p>
            {ai.size === 0 ? (
              <p className="mt-3">No AI calls in the last 30 days.</p>
            ) : (
              <ul className="mt-3 grid gap-3">
                {[...ai.entries()].map(([feature, row]) => (
                  <li key={feature}>
                    <p className="flex justify-between font-semibold"><span>{feature.replaceAll("_", " ")}</span><span className="tabular-nums">{row.total}</span></p>
                    <ul className="text-sm text-muted">
                      {[...row.outcomes.entries()].map(([o, n]) => (
                        <li key={o} className="flex justify-between"><span>{o.replaceAll("_", " ")}</span><span className="tabular-nums">{n}</span></li>
                      ))}
                      <li className="flex justify-between"><span>personal details redacted</span><span className="tabular-nums">{row.redactions}</span></li>
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/staff/admin/ai" className="btn btn-secondary btn-sm mt-4">AI switches</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** Server component helper: the time `days` ago as an ISO string, worked out per request. */
function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

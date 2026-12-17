import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { daysBetween, STAGE_LABEL, TRACK_LABEL } from "@/lib/format";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";

export const metadata: Metadata = { title: "Pipeline" };

/** Kanban columns, in the order work flows. Drafts and withdrawn ideas are not shown. */
const COLUMNS = [
  "submitted", "screening", "evaluation", "adjudication", "feedback", "approved",
  "piloting", "implemented", "awarded", "declined", "under_review",
] as const;

/** Remove characters that have meaning in a PostgREST filter, so search text is only text. */
function cleanSearch(q: string): string {
  return q.replace(/[,()*%\\:."']/g, " ").trim().slice(0, 80);
}

export default async function PipelinePage({ searchParams }: {
  searchParams: Promise<{ track?: string; q?: string; stage?: string }>;
}) {
  await requireRole(["admin"], "/staff/pipeline");
  const sp = await searchParams;
  const track = sp.track === "citizen" || sp.track === "staff" ? sp.track : "";
  const q = cleanSearch(sp.q ?? "");
  const selected = (COLUMNS as readonly string[]).includes(sp.stage ?? "") ? sp.stage! : "screening";

  const supabase = await createClient();
  let query = supabase
    .from("ideas")
    .select("id, ref, title, track_key, stage_key, stage_entered_at, is_assisted, assignments(count)")
    .in("stage_key", [...COLUMNS])
    .order("stage_entered_at", { ascending: true })
    .limit(1000);
  if (track) query = query.eq("track_key", track);
  if (q) query = query.or(`title.ilike.%${q}%,ref.ilike.%${q}%`);
  const { data, error } = await query;

  const ideas = (data ?? []).map((i) => ({
    ...i,
    evaluators: (i.assignments as unknown as { count: number }[])?.[0]?.count ?? 0,
    days: daysBetween(i.stage_entered_at),
  }));
  const byStage = new Map<string, typeof ideas>(COLUMNS.map((c) => [c, []]));
  for (const i of ideas) byStage.get(i.stage_key)?.push(i);

  const filterHref = (stage: string) => {
    const p = new URLSearchParams();
    if (track) p.set("track", track);
    if (q) p.set("q", q);
    p.set("stage", stage);
    return `/staff/pipeline?${p.toString()}`;
  };

  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/pipeline" />
      <PageTitle title="Pipeline" intro="Every submitted idea by stage, both tracks. Open an idea to assign evaluators or move it on; every move asks for a note and is recorded." />

      <form method="get" className="mb-5 grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-end" role="search">
        <div>
          <label htmlFor="pl-q" className="field-label">Search title or reference</label>
          <input id="pl-q" name="q" defaultValue={q} className="input" placeholder="For example: 0142 or cold room" />
        </div>
        <div>
          <label htmlFor="pl-track" className="field-label">Track</label>
          <select id="pl-track" name="track" defaultValue={track} className="input">
            <option value="">Both tracks</option>
            <option value="staff">{TRACK_LABEL.staff}</option>
            <option value="citizen">{TRACK_LABEL.citizen}</option>
          </select>
        </div>
        <div className="flex gap-2">
          <input type="hidden" name="stage" value={selected} />
          <button type="submit" className="btn btn-primary">Show ideas</button>
          {(q || track) && <Link href="/staff/pipeline" className="btn btn-ghost">Clear</Link>}
        </div>
      </form>

      {error && <p className="notice notice-neg mb-4" role="alert">We couldn&apos;t load the pipeline: {error.message}</p>}
      <p className="sr-only" role="status">{ideas.length} ideas shown</p>

      {ideas.length === 0 && !error ? (
        <div className="card p-6">
          <p>{q || track ? "No ideas match your filters." : "No ideas have been submitted yet."}</p>
          {(q || track) && <Link href="/staff/pipeline" className="btn btn-secondary mt-3">Clear filters</Link>}
        </div>
      ) : (
        <>
          {/* On phones the columns become tabs: one stage at a time. */}
          <nav aria-label="Stages" className="mb-4 flex gap-2 overflow-x-auto pb-1 md:hidden">
            {COLUMNS.map((c) => (
              <Link key={c} href={filterHref(c)} aria-current={c === selected ? "page" : undefined}
                className={`btn btn-sm shrink-0 ${c === selected ? "btn-primary" : "btn-secondary"}`}>
                {STAGE_LABEL[c]} <span className="font-normal">({byStage.get(c)!.length})</span>
              </Link>
            ))}
          </nav>

          <div className="md:flex md:gap-3 md:overflow-x-auto md:pb-3">
            {COLUMNS.map((c) => {
              const items = byStage.get(c)!;
              return (
                <section key={c} aria-labelledby={`col-${c}`}
                  className={`${c === selected ? "block" : "hidden"} md:block md:w-64 md:shrink-0 rounded-[6px] bg-raised p-2`}>
                  <h2 id={`col-${c}`} className="flex items-center justify-between px-1 pb-2 text-sm">
                    {STAGE_LABEL[c]} <span className="chip">{items.length}</span>
                  </h2>
                  {items.length === 0 ? (
                    <p className="px-1 pb-2 text-sm text-muted">No ideas in this stage.</p>
                  ) : (
                    <ul className="grid gap-2">
                      {items.map((i) => (
                        <li key={i.id}>
                          <Link href={`/staff/ideas/${i.id}`} className="card block p-3 no-underline hover:border-control">
                            <span className="mono text-xs text-muted">{i.ref}</span>
                            <span className="mt-1 block font-semibold leading-snug">{i.title || "Untitled idea"}</span>
                            <span className="mt-2 flex flex-wrap gap-1.5">
                              <span className={`chip ${i.track_key === "staff" ? "chip-info" : "chip-accent"}`}>{TRACK_LABEL[i.track_key]}</span>
                              {i.is_assisted && <span className="chip">Branch-assisted</span>}
                            </span>
                            <span className="mt-2 flex justify-between text-sm text-muted">
                              <span>{i.days} {i.days === 1 ? "day" : "days"} in stage</span>
                              <span>{i.evaluators} {i.evaluators === 1 ? "evaluator" : "evaluators"}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

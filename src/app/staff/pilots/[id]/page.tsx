import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatPula } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";
import { MilestoneForm, PilotForm } from "@/features/evaluation/pilot-forms";

export const metadata: Metadata = { title: "Pilot" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function todayInGaborone() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Gaborone" }).format(new Date());
}

/** Process owner: start the branch pilot for an approved staff idea, then record impact. */
export default async function PilotPage(props: PageProps<"/staff/pilots/[id]">) {
  const { id } = await props.params;
  await requireRole(["process_owner", "admin"], `/staff/pilots/${id}`);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();

  // RLS: process owners only see staff ideas routed to their department.
  const { data: idea } = await supabase.from("ideas").select("id, ref, title, summary, track_key, stage_key, department_id").eq("id", id).maybeSingle();
  if (!idea) notFound();

  const [{ data: pathway }, { data: branches }, { data: kpis }, { data: milestones }, { data: department }] = await Promise.all([
    supabase.from("pathways").select("confirmed_at, confirmed_label, pilot_branch_id, pilot_start, pilot_baseline, branches(name)").eq("idea_id", id).maybeSingle(),
    supabase.from("branches").select("id, name, is_sample").order("is_sample").order("name"),
    supabase.from("kpis").select("key, label, unit").eq("track_key", "staff").order("label"),
    supabase.from("impact_milestones").select("id, kpi_key, baseline, target, actual, as_of, note").eq("idea_id", id).order("as_of", { ascending: false }),
    idea.department_id ? supabase.from("departments").select("name").eq("id", idea.department_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const kpiBy = new Map((kpis ?? []).map((k) => [k.key, k]));
  const fmt = (n: number | null, unit?: string) => (n === null ? "–" : unit === "BWP" ? formatPula(n) : `${n}${unit && unit !== "BWP" ? ` ${unit}` : ""}`);
  const today = todayInGaborone();
  const started = !!pathway?.pilot_start;

  return (
    <>
      <StaffNav current="/staff" />
      <div className="container-page py-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl">Pilot for <span className="mono">{idea.ref}</span></h1>
          <StageChip stage={idea.stage_key} />
        </div>
        <p className="mt-1 text-lg font-semibold">{idea.title}</p>
        <p className="mt-1 text-sm text-muted">{department ? `${department.name} department` : "Department not set"}</p>

        {idea.track_key !== "staff" ? (
          <p className="card mt-6 p-5">Pilots are for staff ideas only. Citizen ideas follow their confirmed CEDA route.</p>
        ) : !pathway?.confirmed_at ? (
          <div className="card mt-6 p-5">
            <p>The committee has not confirmed this idea&apos;s next step yet. You&apos;ll get an alert when it is ready for a pilot.</p>
            <Link href="/staff" className="btn btn-secondary mt-4">Back to staff home</Link>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            <section className="card min-w-0 p-5" aria-labelledby="pilot-h">
              <h2 id="pilot-h" className="text-lg">The pilot</h2>
              <p className="mt-1 text-sm text-muted">Confirmed next step: {pathway.confirmed_label} (confirmed {formatDate(pathway.confirmed_at)})</p>
              <p className="mt-3 max-w-[68ch] whitespace-pre-line text-sm">{idea.summary}</p>
              <div className="mt-4">
                {started ? (
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
                    <dt className="text-muted">Branch</dt><dd>{pathway.branches?.name ?? "–"}</dd>
                    <dt className="text-muted">Started</dt><dd>{formatDate(pathway.pilot_start)}</dd>
                    <dt className="text-muted">Baseline</dt><dd className="whitespace-pre-line">{pathway.pilot_baseline}</dd>
                  </dl>
                ) : idea.stage_key === "approved" ? (
                  <PilotForm ideaId={id} branches={branches ?? []} today={today} />
                ) : (
                  <p className="text-muted">The pilot can be started while the idea is approved.</p>
                )}
              </div>
            </section>

            <section className="card min-w-0 p-5" aria-labelledby="ms-h">
              <h2 id="ms-h" className="text-lg">Impact milestones</h2>
              <p className="mt-1 text-sm text-muted">Hours and pula saved, and turnaround, measured at the pilot branch.</p>
              {(milestones ?? []).length === 0 ? (
                <p className="mt-3 text-sm">No milestones yet. Record the first figures when the pilot has run for a few weeks.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="table min-w-[28rem]">
                    <thead>
                      <tr><th scope="col">Measure</th><th scope="col">Baseline</th><th scope="col">Target</th><th scope="col">Actual</th><th scope="col">As of</th></tr>
                    </thead>
                    <tbody>
                      {(milestones ?? []).map((m) => {
                        const k = kpiBy.get(m.kpi_key);
                        return (
                          <tr key={m.id}>
                            <td>{k?.label ?? m.kpi_key}{m.note && <span className="block text-xs text-muted">{m.note}</span>}</td>
                            <td className="tabular-nums">{fmt(m.baseline, k?.unit)}</td>
                            <td className="tabular-nums">{fmt(m.target, k?.unit)}</td>
                            <td className="tabular-nums">{fmt(m.actual, k?.unit)}</td>
                            <td>{formatDate(m.as_of)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {started && (
                <div className="mt-5 border-t border-rule pt-5">
                  <h3 className="mb-3 text-base">Record figures</h3>
                  <MilestoneForm ideaId={id} kpis={kpis ?? []} today={today} />
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}

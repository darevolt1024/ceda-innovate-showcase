import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, TRACK_LABEL } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";

export const metadata: Metadata = { title: "Evaluate" };

/** Ideas assigned to me. Titles are hidden until I declare that I have no conflict. */
export default async function EvaluateList() {
  const session = await requireRole(["evaluator"], "/staff/evaluate");
  const supabase = await createClient();
  const { data } = await supabase
    .from("assignments")
    .select("idea_id, coi_status, submitted_at, created_at, ideas!inner(ref, title, track_key, stage_key, current_version)")
    .eq("evaluator_id", session.userId)
    .order("created_at", { ascending: false });
  const rows = data ?? [];

  const status = (r: (typeof rows)[number]) => {
    if (r.coi_status === "pending") return <span className="chip chip-warn">Declare any conflict</span>;
    if (r.coi_status === "declared") return <span className="chip">Conflict declared</span>;
    if (r.submitted_at) return <span className="chip chip-pos">Scores submitted</span>;
    if (r.ideas.stage_key === "feedback") return <span className="chip chip-warn">Clock paused</span>;
    if (r.ideas.stage_key === "evaluation") return <span className="chip chip-info">Ready to score</span>;
    return <span className="chip">Not open for scoring</span>;
  };

  return (
    <>
      <StaffNav current="/staff/evaluate" />
      <div className="container-page py-8">
        <h1 className="text-2xl md:text-3xl">Evaluate</h1>
        <p className="mt-1 text-muted">
          {rows.length === 1 ? "1 idea is" : `${rows.length} ideas are`} assigned to you. Score each one on its own before you see anyone else&apos;s scores.
        </p>

        {rows.length === 0 ? (
          <div className="card mt-6 p-6">
            <p>Nothing is assigned to you right now. The Innovation Unit will alert you when there is.</p>
            <Link href="/staff" className="btn btn-secondary mt-4">Back to staff home</Link>
          </div>
        ) : (
          <ul className="card mt-6 divide-y divide-rule">
            {rows.map((r) => {
              // Until the conflict check, show only the reference and track, never the title.
              const showTitle = r.coi_status === "none";
              return (
                <li key={r.idea_id}>
                  <Link href={`/staff/evaluate/${r.idea_id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 no-underline hover:bg-raised">
                    <div className="min-w-0">
                      <div className="font-semibold">{showTitle ? r.ideas.title : r.coi_status === "declared" ? "Hidden after your conflict declaration" : "Declare any conflict to see the title"}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                        <span className="mono">{r.ideas.ref}</span>
                        <span>{TRACK_LABEL[r.ideas.track_key] ?? r.ideas.track_key}</span>
                        {showTitle && <StageChip stage={r.ideas.stage_key} />}
                        {showTitle && r.ideas.current_version > 1 && <span>Version {r.ideas.current_version}</span>}
                        <span>Assigned {formatDate(r.created_at)}</span>
                      </div>
                    </div>
                    {status(r)}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

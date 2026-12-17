import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { daysBetween, formatDate, TRACK_LABEL } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";

export const metadata: Metadata = { title: "Committee" };

export default async function CommitteeList() {
  const session = await requireRole(["committee"], "/staff/committee");
  const supabase = await createClient();
  const since = daysAgoIso(45);

  const [{ data: waiting }, { data: recent }, { data: reviews }] = await Promise.all([
    supabase.from("ideas").select("id, ref, title, track_key, stage_key, stage_entered_at").eq("stage_key", "adjudication").order("stage_entered_at"),
    supabase
      .from("ideas")
      .select("id, ref, title, track_key, stage_key, stage_entered_at")
      .in("stage_key", ["feedback", "approved"])
      .gte("stage_entered_at", since)
      .order("stage_entered_at", { ascending: false }),
    supabase
      .from("appeals")
      .select("id, requested_at, deadline_at, outcome, grounds_type, ideas!inner(ref, title)")
      .eq("reviewer_id", session.userId)
      .order("requested_at", { ascending: false }),
  ]);

  // Approved ideas whose next step is not yet confirmed still need the committee.
  const approvedIds = (recent ?? []).filter((r) => r.stage_key === "approved").map((r) => r.id);
  const { data: pathways } = approvedIds.length
    ? await supabase.from("pathways").select("idea_id, confirmed_at").in("idea_id", approvedIds)
    : { data: [] };
  const unconfirmed = new Set((pathways ?? []).filter((p) => !p.confirmed_at).map((p) => p.idea_id));

  return (
    <>
      <StaffNav current="/staff/committee" />
      <div className="container-page py-8">
        <h1 className="text-2xl md:text-3xl">Committee</h1>
        <p className="mt-1 text-muted">Ideas waiting for a decision. Your decision on an approved idea includes its CEDA next step.</p>

        <section className="mt-6" aria-labelledby="h-wait">
          <h2 id="h-wait" className="text-lg">Waiting for a decision</h2>
          {(waiting ?? []).length === 0 ? (
            <p className="card mt-3 p-5">No ideas are waiting for the committee. Evaluated ideas arrive here when the Innovation Unit moves them on.</p>
          ) : (
            <ul className="card mt-3 divide-y divide-rule">
              {(waiting ?? []).map((i) => (
                <IdeaRow key={i.id} href={`/staff/committee/${i.id}`} idea={i} extra={`${daysBetween(i.stage_entered_at)} days waiting`} />
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8" aria-labelledby="h-reviews">
          <h2 id="h-reviews" className="text-lg">Decline reviews assigned to you</h2>
          {(reviews ?? []).length === 0 ? (
            <p className="card mt-3 p-5">No reviews are assigned to you.</p>
          ) : (
            <ul className="card mt-3 divide-y divide-rule">
              {(reviews ?? []).map((a) => (
                <li key={a.id}>
                  <Link href={`/staff/reviews/${a.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 no-underline hover:bg-raised">
                    <div className="min-w-0">
                      <div className="font-semibold">{a.ideas.title}</div>
                      <div className="mt-1 flex flex-wrap gap-2 text-sm text-muted">
                        <span className="mono">{a.ideas.ref}</span>
                        <span>Requested {formatDate(a.requested_at)}</span>
                        <span>{a.grounds_type === "new_information" ? "New information" : "Process not followed"}</span>
                      </div>
                    </div>
                    {a.outcome ? <span className="chip chip-pos">Decided</span> : <span className="chip chip-warn">Open</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8" aria-labelledby="h-recent">
          <h2 id="h-recent" className="text-lg">Recently decided</h2>
          {(recent ?? []).length === 0 ? (
            <p className="card mt-3 p-5">Nothing decided in the last 45 days.</p>
          ) : (
            <ul className="card mt-3 divide-y divide-rule">
              {(recent ?? []).map((i) => (
                <IdeaRow
                  key={i.id}
                  href={`/staff/committee/${i.id}`}
                  idea={i}
                  extra={unconfirmed.has(i.id) ? "Next step to confirm" : formatDate(i.stage_entered_at)}
                  warn={unconfirmed.has(i.id)}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function IdeaRow({
  href,
  idea,
  extra,
  warn,
}: {
  href: string;
  idea: { ref: string; title: string; track_key: string; stage_key: string };
  extra: string;
  warn?: boolean;
}) {
  return (
    <li>
      <Link href={href} className="flex flex-wrap items-center justify-between gap-3 p-4 no-underline hover:bg-raised">
        <div className="min-w-0">
          <div className="font-semibold">{idea.title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="mono">{idea.ref}</span>
            <span>{TRACK_LABEL[idea.track_key] ?? idea.track_key}</span>
            <StageChip stage={idea.stage_key} />
          </div>
        </div>
        <span className={warn ? "chip chip-warn" : "text-sm text-muted"}>{extra}</span>
      </Link>
    </li>
  );
}

/** Server component helper: the time `days` ago as an ISO string, worked out per request. */
function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

import Link from "next/link";
import type { Metadata } from "next";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Staff home" };

/** A role-aware home: one card per role the person holds, with live counts from the database. */
export default async function StaffHome() {
  const session = await requireRole(STAFF_ROLES, "/staff");
  const supabase = await createClient();
  const has = (r: string) => session.roles.includes(r as never);
  const firstName = session.profile?.full_name?.split(" ")[0];

  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;

  // Evaluator
  let evaluator: { assigned: number; waitingCoi: number; toScore: number } | null = null;
  if (has("evaluator")) {
    const { data } = await supabase
      .from("assignments")
      .select("coi_status, submitted_at, ideas!inner(stage_key)")
      .eq("evaluator_id", session.userId);
    const rows = data ?? [];
    evaluator = {
      assigned: rows.length,
      waitingCoi: rows.filter((r) => r.coi_status === "pending").length,
      toScore: rows.filter((r) => r.coi_status === "none" && !r.submitted_at && r.ideas?.stage_key === "evaluation").length,
    };
  }

  // Committee
  let committee: { adjudication: number; reviews: number } | null = null;
  if (has("committee")) {
    const [adjudication, reviews] = await Promise.all([
      count(supabase.from("ideas").select("id", { count: "exact", head: true }).eq("stage_key", "adjudication")),
      count(supabase.from("appeals").select("id", { count: "exact", head: true }).eq("reviewer_id", session.userId).is("outcome", null)),
    ]);
    committee = { adjudication, reviews };
  }

  // Admin
  let admin: { toScreen: number; inScreening: number } | null = null;
  if (has("admin")) {
    const [toScreen, inScreening] = await Promise.all([
      count(supabase.from("ideas").select("id", { count: "exact", head: true }).eq("stage_key", "submitted")),
      count(supabase.from("ideas").select("id", { count: "exact", head: true }).eq("stage_key", "screening")),
    ]);
    admin = { toScreen, inScreening };
  }

  // Process owner: staff ideas in their department with a confirmed pathway.
  let pilots: { id: string; ref: string; title: string; stage_key: string; started: boolean }[] | null = null;
  if (has("process_owner")) {
    const { data } = await supabase
      .from("pathways")
      .select("idea_id, pilot_start, confirmed_at, ideas!inner(ref, title, stage_key, track_key)")
      .not("confirmed_at", "is", null)
      .eq("ideas.track_key", "staff");
    pilots = (data ?? []).map((p) => ({
      id: p.idea_id,
      ref: p.ideas.ref,
      title: p.ideas.title,
      stage_key: p.ideas.stage_key,
      started: !!p.pilot_start,
    }));
  }

  // Notifications for this staff member (assigned, stage changes, appeals, pathways).
  const [{ count: unread }, { data: latest }] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", session.userId).is("read_at", null),
    supabase.from("notifications").select("id, title, link, read_at, created_at").eq("user_id", session.userId)
      .order("created_at", { ascending: false }).limit(5),
  ]);

  return (
    <>
      <StaffNav current="/staff" />
      <div className="container-page py-8">
        <h1 className="text-2xl md:text-3xl">{firstName ? `Good to see you, ${firstName}` : "Staff home"}</h1>
        <p className="mt-1 text-muted">What needs you today, for each of your roles.</p>

        <section className="card mt-6 p-5" aria-labelledby="h-notes">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="h-notes" className="text-lg">
              Your notifications {!!unread && unread > 0 && <span className="chip chip-accent ml-2 align-middle">{unread} new</span>}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Link href="/portal/notifications" className="btn btn-secondary">See all</Link>
              <Link href="/portal/account/security" className="btn btn-ghost">Password and sign-in</Link>
              <Link href="/portal/account" className="btn btn-ghost">Email alerts</Link>
            </div>
          </div>
          {(latest ?? []).length === 0 ? (
            <p className="mt-2 text-muted">Nothing new. We&apos;ll let you know when an idea needs you.</p>
          ) : (
            <ul className="mt-3 divide-y divide-rule">
              {(latest ?? []).map((n) => (
                <li key={n.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                  {n.link ? <Link href={n.link} className={n.read_at ? "" : "font-semibold"}>{n.title}</Link> : <span className={n.read_at ? "" : "font-semibold"}>{n.title}</span>}
                  <span className="text-sm text-muted">{formatDate(n.created_at, true)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {evaluator && (
            <section className="card p-5" aria-labelledby="h-eval">
              <h2 id="h-eval" className="text-lg">Evaluate</h2>
              <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
                <Stat label="Assigned to you" value={evaluator.assigned} />
                <Stat label="Waiting for your conflict check" value={evaluator.waitingCoi} />
                <Stat label="Ready to score" value={evaluator.toScore} />
              </dl>
              <div className="mt-4 flex flex-wrap gap-2"><Link href="/staff/evaluate" className="btn btn-primary">Open your assignments</Link><Link href="/staff/reach" className="btn btn-secondary">Reach by district</Link></div>
            </section>
          )}

          {committee && (
            <section className="card p-5" aria-labelledby="h-cm">
              <h2 id="h-cm" className="text-lg">Committee</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-center">
                <Stat label="Waiting for a decision" value={committee.adjudication} />
                <Stat label="Decline reviews assigned to you" value={committee.reviews} />
              </dl>
              <div className="mt-4 flex flex-wrap gap-2"><Link href="/staff/committee" className="btn btn-primary">Open the committee list</Link><Link href="/staff/reach" className="btn btn-secondary">Reach by district</Link></div>
            </section>
          )}

          {admin && (
            <section className="card p-5" aria-labelledby="h-admin">
              <h2 id="h-admin" className="text-lg">Innovation Unit</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-center">
                <Stat label="New ideas to screen" value={admin.toScreen} />
                <Stat label="In screening" value={admin.inScreening} />
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/staff/pipeline" className="btn btn-primary">Pipeline</Link>
                <Link href="/staff/admin" className="btn btn-secondary">Settings</Link>
                <Link href="/staff/reports" className="btn btn-secondary">Reports</Link>
                <Link href="/staff/audit" className="btn btn-secondary">Audit trail</Link>
              </div>
            </section>
          )}

          {pilots && (
            <section className="card p-5" aria-labelledby="h-po">
              <h2 id="h-po" className="text-lg">Pilots for your department</h2>
              {pilots.length === 0 ? (
                <p className="mt-3 text-muted">No approved staff ideas are waiting for a pilot yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-rule">
                  {pilots.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <Link href={`/staff/pilots/${p.id}`} className="font-semibold">{p.title}</Link>
                        <div className="text-sm text-muted"><span className="mono">{p.ref}</span></div>
                      </div>
                      {p.started ? <StageChip stage={p.stage_key} /> : <span className="chip chip-warn">Choose a pilot branch</span>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {has("chat_agent") && (
            <section className="card p-5" aria-labelledby="h-chat">
              <h2 id="h-chat" className="text-lg">Live chat</h2>
              <p className="mt-2 text-muted">Answer citizens and staff during working hours, up to three chats at a time.</p>
              <Link href="/staff/chat" className="btn btn-primary mt-4">Open the chat console</Link>
            </section>
          )}

          {has("branch_officer") && (
            <section className="card p-5" aria-labelledby="h-branch">
              <h2 id="h-branch" className="text-lg">Branch desk</h2>
              <p className="mt-2 text-muted">Submit an idea for a walk-in citizen, with their recorded consent.</p>
              <Link href="/branch" className="btn btn-primary mt-4">Open the branch desk</Link>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse rounded-[6px] bg-raised p-3">
      <dt className="mt-1 text-xs text-muted">{label}</dt>
      <dd className="font-display text-2xl font-semibold">{value}</dd>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { daysBetween, formatDate, formatPula, STAGE_LABEL, TRACK_LABEL } from "@/lib/format";
import { StageChip } from "@/components/ui/stage-chip";
import { AdminNav } from "@/features/admin/admin-nav";
import { AssignForm, DepartmentForm, MoveForm } from "@/features/admin/idea-forms";
import { AuditRow, type AuditEntry } from "@/features/admin/audit-row";

export const metadata: Metadata = { title: "Idea (admin view)" };

const COI_LABEL: Record<string, { text: string; cls: string }> = {
  pending: { text: "Conflict not declared yet", cls: "chip chip-warn" },
  none: { text: "No conflict", cls: "chip chip-pos" },
  declared: { text: "Conflict declared", cls: "chip chip-neg" },
};
const OUTCOME_LABEL: Record<string, string> = { approve: "Approved", decline: "Declined", more_info: "More information requested" };
const BUSINESS_STAGE: Record<string, string> = { idea: "Idea", startup: "Start-up", existing: "Existing business" };

function answerText(v: unknown): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export default async function AdminIdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(["admin"], `/staff/ideas/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: idea } = await supabase.from("ideas").select("*").eq("id", id).maybeSingle();
  if (!idea) notFound();

  const [
    { data: history }, { data: assignments }, { data: transitions }, { data: decisions },
    { data: audit }, { data: fields }, { data: departments }, { data: evaluatorRoles }, { data: consent }, { data: challenge },
  ] = await Promise.all([
    supabase.from("stage_history").select("id, from_stage, to_stage, actor_id, note, created_at").eq("idea_id", id).order("created_at"),
    supabase.from("assignments").select("evaluator_id, coi_status, coi_note, submitted_at, created_at").eq("idea_id", id).order("created_at"),
    supabase.from("stage_transitions").select("to_stage, track_key").eq("from_stage", idea.stage_key).eq("actor", "admin"),
    supabase.from("decisions").select("id, outcome, rationale, suggested_next_step, decided_by, created_at").eq("idea_id", id).order("created_at"),
    supabase.from("audit_log").select("id, at, actor_id, action, table_name, row_id, idea_id, old_data, new_data").eq("idea_id", id).order("at", { ascending: false }).limit(50),
    supabase.from("form_fields").select("key, label, step, position").eq("track_key", idea.track_key).order("step").order("position"),
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("user_roles").select("user_id").eq("role_key", "evaluator"),
    idea.is_assisted
      ? supabase.from("assisted_consents").select("citizen_name, citizen_email, method, consent_text_version, ai_consent, otp_verified_at, captured_at, withdrawn_at, claimed_at, officer_id").eq("idea_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
    idea.challenge_id
      ? supabase.from("challenges").select("title").eq("id", idea.challenge_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  // Record that an admin opened the full idea (reads that matter are audited too).
  await supabase.rpc("log_event", { p_action: "idea_viewed_by_admin", p_idea: id });

  // One lookup for every person named on the page.
  const personIds = new Set<string>();
  [idea.owner_id, idea.submitted_by, consent?.officer_id].forEach((p) => p && personIds.add(p));
  history?.forEach((h) => h.actor_id && personIds.add(h.actor_id));
  assignments?.forEach((a) => personIds.add(a.evaluator_id));
  decisions?.forEach((d) => personIds.add(d.decided_by));
  audit?.forEach((a) => a.actor_id && personIds.add(a.actor_id));
  evaluatorRoles?.forEach((r) => personIds.add(r.user_id));
  const { data: people } = await supabase.from("profiles").select("id, full_name, email").in("id", [...personIds]);
  const person = new Map((people ?? []).map((p) => [p.id, p]));
  const nameOf = (pid: string | null | undefined) => (pid ? person.get(pid)?.full_name || person.get(pid)?.email || "Unknown person" : "System");

  const moves = (transitions ?? [])
    .filter((t) => t.track_key === null || t.track_key === idea.track_key)
    .map((t) => ({ to: t.to_stage, label: STAGE_LABEL[t.to_stage] ?? t.to_stage }));
  const assignedIds = new Set((assignments ?? []).map((a) => a.evaluator_id));
  const candidates = (evaluatorRoles ?? [])
    .map((r) => r.user_id)
    .filter((uid) => uid !== idea.owner_id && uid !== idea.submitted_by && !assignedIds.has(uid))
    .map((uid) => ({ id: uid, name: nameOf(uid) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const canAssign = idea.stage_key === "screening" || idea.stage_key === "evaluation";
  const answers = (idea.answers ?? {}) as Record<string, unknown>;
  const labelled = new Set((fields ?? []).map((f) => f.key));
  const owner = idea.owner_id ? person.get(idea.owner_id) : null;

  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/pipeline" />
      <p className="mb-2 text-sm"><Link href="/staff/pipeline">Pipeline</Link></p>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <p className="mono text-sm text-muted">{idea.ref}</p>
          <h1 className="mt-1 text-2xl md:text-3xl">{idea.title || "Untitled idea"}</h1>
          <p className="mt-2 text-muted">
            {TRACK_LABEL[idea.track_key]} · {challenge ? `${challenge.title} challenge` : "Open idea"}
            {idea.submitted_at && <> · submitted {formatDate(idea.submitted_at)}</>} · version {idea.current_version}
          </p>
        </div>
        <div className="text-right">
          <StageChip stage={idea.stage_key} />
          <p className="mt-1 text-sm text-muted">{daysBetween(idea.stage_entered_at)} days in this stage</p>
        </div>
      </div>

      <p className="notice notice-info mb-6">Innovation Unit view. You can see the innovator&apos;s name and contact details here; evaluators can&apos;t.</p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-6">
          <section className="card p-5" aria-labelledby="h-summary">
            <h2 id="h-summary" className="text-lg">Summary</h2>
            <p className="mt-2 whitespace-pre-line">{idea.summary || "No summary given."}</p>
            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {(fields ?? []).map((f) => (
                <div key={f.key} className="sm:col-span-2">
                  <dt className="text-sm font-semibold text-muted">{f.label}</dt>
                  <dd className="whitespace-pre-line">{answerText(answers[f.key])}</dd>
                </div>
              ))}
              {Object.keys(answers).filter((k) => !labelled.has(k)).map((k) => (
                <div key={k}>
                  <dt className="mono text-sm text-muted">{k}</dt>
                  <dd>{answerText(answers[k])}</dd>
                </div>
              ))}
            </dl>
            {idea.track_key === "citizen" && (
              <dl className="mt-4 grid gap-3 border-t border-rule pt-4 sm:grid-cols-3">
                <div><dt className="text-sm text-muted">A business?</dt><dd>{answerText(idea.is_business)}</dd></div>
                <div><dt className="text-sm text-muted">Business stage</dt><dd>{idea.business_stage ? BUSINESS_STAGE[idea.business_stage] : "–"}</dd></div>
                <div><dt className="text-sm text-muted">Citizen ownership</dt><dd>{idea.citizen_ownership_pct === null ? "–" : `${idea.citizen_ownership_pct}%`}</dd></div>
                <div><dt className="text-sm text-muted">Funding needed</dt><dd>{formatPula(idea.funding_needed) || "–"}</dd></div>
                <div><dt className="text-sm text-muted">Collateral shortfall</dt><dd>{answerText(idea.collateral_shortfall)}</dd></div>
                <div><dt className="text-sm text-muted">Wants an equity partner</dt><dd>{answerText(idea.wants_equity)}</dd></div>
              </dl>
            )}
          </section>

          <section className="card p-5" aria-labelledby="h-history">
            <h2 id="h-history" className="text-lg">Stage history</h2>
            {(history ?? []).length === 0 ? <p className="mt-2 text-muted">No moves yet.</p> : (
              <ol className="mt-3 grid gap-3">
                {history!.map((h) => (
                  <li key={h.id} className="border-l-2 border-border pl-3">
                    <p><span className="font-semibold">{h.from_stage ? `${STAGE_LABEL[h.from_stage] ?? h.from_stage} → ` : ""}{STAGE_LABEL[h.to_stage] ?? h.to_stage}</span></p>
                    <p className="text-sm text-muted">{nameOf(h.actor_id)} · {formatDate(h.created_at, true)}</p>
                    {h.note && <p className="mt-1 text-sm">{h.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>

          {(decisions ?? []).length > 0 && (
            <section className="card p-5" aria-labelledby="h-decisions">
              <h2 id="h-decisions" className="text-lg">Committee decisions</h2>
              <ul className="mt-3 grid gap-3">
                {decisions!.map((d) => (
                  <li key={d.id}>
                    <p className="font-semibold">{OUTCOME_LABEL[d.outcome] ?? d.outcome}</p>
                    <p className="text-sm text-muted">{nameOf(d.decided_by)} · {formatDate(d.created_at, true)}</p>
                    <p className="mt-1 text-sm">{d.rationale}</p>
                    {d.suggested_next_step && <p className="mt-1 text-sm">Suggested next step: {d.suggested_next_step}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card p-5" aria-labelledby="h-audit">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="h-audit" className="text-lg">Audit trail for this idea</h2>
              <Link href={`/staff/audit?idea=${encodeURIComponent(idea.ref)}`} className="text-sm">Open in the audit viewer</Link>
            </div>
            <p className="mt-1 text-sm text-muted">Latest 50 entries. The log is append-only: nobody, including admins, can edit or delete it.</p>
            <ul className="mt-2">
              {(audit ?? []).map((a) => <AuditRow key={a.id} entry={a as AuditEntry} actor={nameOf(a.actor_id)} />)}
            </ul>
          </section>
        </div>

        <aside className="grid min-w-0 content-start gap-6">
          <section className="card p-5" aria-labelledby="h-move">
            <h2 id="h-move" className="text-lg">Move this idea</h2>
            {moves.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                There&apos;s no admin move from {STAGE_LABEL[idea.stage_key] ?? idea.stage_key}. Decisions, feedback, reviews and pilots are made by the committee, the innovator or the process owner.
              </p>
            ) : (
              <div className="mt-3"><MoveForm ideaId={idea.id} moves={moves} /></div>
            )}
          </section>

          <section className="card p-5" aria-labelledby="h-people">
            <h2 id="h-people" className="text-lg">Innovator</h2>
            {owner ? (
              <p className="mt-2">{owner.full_name || "Name not given"}<br /><span className="text-sm text-muted">{owner.email}</span></p>
            ) : <p className="mt-2 text-muted">Not claimed yet (branch-assisted).</p>}
            {idea.is_assisted && (
              <div className="mt-4 border-t border-rule pt-4 text-sm">
                <p className="font-semibold">Branch-assisted submission</p>
                <p className="mt-1">Assisting officer: {nameOf(idea.submitted_by)}</p>
                {consent ? (
                  <ul className="mt-2 grid gap-1 text-muted">
                    <li>Citizen: {consent.citizen_name} ({consent.citizen_email})</li>
                    <li>Consent by {consent.method === "email_otp" ? "email code" : "signed form"}, text version {consent.consent_text_version}</li>
                    <li>{consent.otp_verified_at ? `Code confirmed ${formatDate(consent.otp_verified_at, true)}` : consent.method === "email_otp" ? "Code not confirmed yet" : `Captured ${formatDate(consent.captured_at, true)}`}</li>
                    <li>AI processing: {consent.ai_consent ? "agreed" : "not agreed"}</li>
                    <li>{consent.claimed_at ? `Claimed by the citizen ${formatDate(consent.claimed_at)}` : "Not claimed by the citizen yet"}</li>
                    {consent.withdrawn_at && <li className="text-negative">Consent withdrawn {formatDate(consent.withdrawn_at)}</li>}
                  </ul>
                ) : <p className="mt-1 text-muted">No consent record found.</p>}
              </div>
            )}
          </section>

          {idea.track_key === "staff" && (
            <section className="card p-5" aria-labelledby="h-dept">
              <h2 id="h-dept" className="text-lg">Department</h2>
              <div className="mt-3"><DepartmentForm ideaId={idea.id} current={idea.department_id} departments={departments ?? []} /></div>
            </section>
          )}

          <section className="card p-5" aria-labelledby="h-eval">
            <h2 id="h-eval" className="text-lg">Evaluators</h2>
            <p className="mt-1 text-sm text-muted">At least two without a conflict are needed before evaluation starts.</p>
            {(assignments ?? []).length === 0 ? <p className="mt-3">No evaluators assigned yet.</p> : (
              <ul className="mt-3 grid gap-3">
                {assignments!.map((a) => (
                  <li key={a.evaluator_id}>
                    <p className="font-semibold">{nameOf(a.evaluator_id)}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      <span className={COI_LABEL[a.coi_status]?.cls ?? "chip"}>{COI_LABEL[a.coi_status]?.text ?? a.coi_status}</span>
                      <span className={a.submitted_at ? "chip chip-pos" : "chip"}>{a.submitted_at ? `Scores submitted ${formatDate(a.submitted_at)}` : "Scores not submitted"}</span>
                    </p>
                    {a.coi_note && <p className="mt-1 text-sm text-muted">Conflict note: {a.coi_note}</p>}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 border-t border-rule pt-4">
              {canAssign ? (
                candidates.length > 0 ? <AssignForm ideaId={idea.id} evaluators={candidates} />
                  : <p className="text-sm text-muted">Every available evaluator is already assigned. Grant the evaluator role to someone in Users and roles.</p>
              ) : (
                <p className="text-sm text-muted">Evaluators are assigned during screening or evaluation.</p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

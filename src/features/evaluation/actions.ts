"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendEmailsSoon } from "@/lib/email/outbox";

/**
 * Server actions for evaluation, committee, reviews and pilots.
 * Every stage change goes through a database function, which checks permissions itself.
 * We pass its error message straight to the user: they are written for users.
 */

export type ActionResult = { ok: boolean; error?: string; message?: string };

const fail = (error: string): ActionResult => ({ ok: false, error });

// ---------------------------------------------------------------------------
// Evaluator
// ---------------------------------------------------------------------------

export async function declareCoi(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ideaId = String(form.get("ideaId") ?? "");
  const choice = String(form.get("coi") ?? "");
  const note = String(form.get("note") ?? "").trim();
  if (choice !== "none" && choice !== "conflict") return fail("Choose whether you have a conflict of interest.");
  if (choice === "conflict" && note.length < 3) return fail("Say briefly what the conflict is, so the admin can reassign the idea.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("declare_coi", {
    p_idea: ideaId,
    p_has_conflict: choice === "conflict",
    p_note: note || undefined,
  });
  if (error) return fail(error.message);
  revalidatePath(`/staff/evaluate/${ideaId}`);
  revalidatePath("/staff/evaluate");
  return { ok: true };
}

/** Autosave one criterion. Called on every click; RLS only allows it before submit. */
export async function saveScore(input: { ideaId: string; criterion: string; score: number; comment: string | null }): Promise<ActionResult & { savedAt?: string }> {
  if (!Number.isInteger(input.score) || input.score < 1 || input.score > 5) return fail("Scores go from 1 to 5.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Your session has ended. Sign in again.");
  const savedAt = new Date().toISOString();
  const { error } = await supabase.from("scores").upsert({
    idea_id: input.ideaId,
    evaluator_id: user.id,
    criterion_key: input.criterion,
    score: input.score,
    comment: input.comment && input.comment.trim() ? input.comment.trim().slice(0, 2000) : null,
    updated_at: savedAt,
  });
  if (error) return fail("We couldn't save that score. Check that the idea is still in evaluation and try again.");
  return { ok: true, savedAt };
}

export async function submitScores(input: { ideaId: string; overall: string }): Promise<ActionResult> {
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("submit_scores", { p_idea: input.ideaId, p_overall: input.overall.trim() });
  if (error) return fail(error.message);
  revalidatePath(`/staff/evaluate/${input.ideaId}`);
  revalidatePath("/staff/evaluate");
  return { ok: true, message: "Scores submitted and locked." };
}

/** Evaluators (and committee) ask the innovator a question in the secure thread. */
export async function postMessage(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ideaId = String(form.get("ideaId") ?? "");
  const body = String(form.get("body") ?? "").trim();
  const back = String(form.get("back") ?? "");
  if (body.length < 5) return fail("Write your question (at least 5 characters).");
  if (body.length > 5000) return fail("Keep the message under 5,000 characters.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Your session has ended. Sign in again.");
  const { error } = await supabase.from("idea_messages").insert({ idea_id: ideaId, author_id: user.id, from_ceda: true, kind: "message", body });
  if (error) return fail("We couldn't send the message. You may no longer have access to this idea.");
  if (back.startsWith("/staff/")) revalidatePath(back);
  return { ok: true, message: "Sent. The innovator sees it in their secure thread." };
}

// ---------------------------------------------------------------------------
// Committee
// ---------------------------------------------------------------------------

export async function recordDecision(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ideaId = String(form.get("ideaId") ?? "");
  const outcome = String(form.get("outcome") ?? "");
  const rationale = String(form.get("rationale") ?? "").trim();
  const nextStep = String(form.get("nextStep") ?? "").trim();
  const publicSource = String(form.get("publicSource") ?? "").trim();
  const reasons = form.getAll("reasons").map(String);

  if (!["approve", "more_info", "decline"].includes(outcome)) return fail("Choose a decision.");
  if (rationale.length < 10) return fail("Explain the decision in at least 10 characters. The innovator reads this.");
  if (outcome === "decline" && reasons.length === 0) return fail("Choose at least one reason, so the innovator knows what to improve.");

  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("record_decision", {
    p_idea: ideaId,
    p_outcome: outcome,
    p_rationale: rationale,
    p_reasons: outcome === "decline" ? reasons : [],
    p_next_step: nextStep || undefined,
    p_public_source: publicSource || undefined,
  });
  if (error) return fail(error.message);
  revalidatePath(`/staff/committee/${ideaId}`);
  revalidatePath("/staff/committee");
  const msg = { approve: "Approved. Now confirm the next step below.", more_info: "Sent back to the innovator with your question. Scores are kept.", decline: "Declined. The innovator sees your reasons and can ask for a review within 30 days." }[outcome];
  return { ok: true, message: msg };
}

export async function confirmPathway(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ideaId = String(form.get("ideaId") ?? "");
  const routeKey = String(form.get("route") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const addedKeys = form.getAll("added").map(String).filter((k) => k && k !== routeKey).slice(0, 2);
  if (!routeKey) return fail("Choose the main route.");

  const supabase = await createClient();
  // Labels come from the database, never from the form.
  const [{ data: products }, { data: rules }, { data: pathway }] = await Promise.all([
    supabase.from("ceda_products").select("key, name"),
    supabase.from("pathway_rules").select("route_key, route_label"),
    supabase.from("pathways").select("recommended_route, recommended_label, recommended_added").eq("idea_id", ideaId).maybeSingle(),
  ]);
  if (!pathway) return fail("There is no recommendation for this idea yet.");
  const recAdded = (pathway.recommended_added ?? []) as { key: string; label: string }[];
  // The recommendation's own labels win, so keeping the recommendation never counts as a change.
  const labels = new Map<string, string>();
  for (const p of products ?? []) labels.set(p.key, p.name);
  for (const r of rules ?? []) labels.set(r.route_key, r.route_label);
  for (const a of recAdded) labels.set(a.key, a.label);
  labels.set(pathway.recommended_route, pathway.recommended_label);
  const label = labels.get(routeKey);
  if (!label) return fail("That route is not in CEDA's list. Choose another.");
  // Keep the recommended order first so an unchanged selection compares equal in the database.
  const order = (k: string) => {
    const i = recAdded.findIndex((a) => a.key === k);
    return i === -1 ? 100 : i;
  };
  const added = addedKeys
    .filter((k) => labels.has(k))
    .sort((a, b) => order(a) - order(b))
    .map((k) => ({ key: k, label: labels.get(k)! }));

  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("confirm_pathway", {
    p_idea: ideaId,
    p_route_key: routeKey,
    p_route_label: label,
    p_added: added,
    p_reason: reason || undefined,
  });
  if (error) return fail(error.message);
  revalidatePath(`/staff/committee/${ideaId}`);
  return { ok: true, message: "Next step confirmed. The innovator has been told." };
}

export async function decideAppeal(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const appealId = String(form.get("appealId") ?? "");
  const outcome = String(form.get("outcome") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!["upheld", "overturned", "re_evaluate"].includes(outcome)) return fail("Choose an outcome.");
  if (reason.length < 10) return fail("Give your reason in at least 10 characters. The innovator reads this.");
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("decide_appeal", { p_appeal: appealId, p_outcome: outcome, p_reason: reason });
  if (error) return fail(error.message);
  revalidatePath(`/staff/reviews/${appealId}`);
  return { ok: true, message: "Review decided. The innovator has been told." };
}

// ---------------------------------------------------------------------------
// Process owner: pilots and impact milestones
// ---------------------------------------------------------------------------

export async function startPilot(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ideaId = String(form.get("ideaId") ?? "");
  const branch = String(form.get("branch") ?? "");
  const start = String(form.get("start") ?? "");
  const baseline = String(form.get("baseline") ?? "").trim();
  if (!branch) return fail("Choose the pilot branch.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return fail("Choose a start date.");
  if (baseline.length < 5) return fail("Describe the baseline: how the process performs today.");
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("start_pilot", { p_idea: ideaId, p_branch: branch, p_start: start, p_baseline: baseline });
  if (error) return fail(error.message);
  revalidatePath(`/staff/pilots/${ideaId}`);
  return { ok: true, message: "Pilot started. The innovator can see the branch and start date." };
}

function num(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim().replace(/,/g, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export async function addMilestone(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ideaId = String(form.get("ideaId") ?? "");
  const kpi = String(form.get("kpi") ?? "");
  const asOf = String(form.get("asOf") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const baseline = num(form.get("baseline"));
  const target = num(form.get("target"));
  const actual = num(form.get("actual"));
  if (!kpi) return fail("Choose what you are measuring.");
  if ([baseline, target, actual].some((n) => Number.isNaN(n))) return fail("Baseline, target and actual must be numbers.");
  if (baseline === null && target === null && actual === null) return fail("Enter at least one figure.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return fail("Choose the date these figures are for.");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Your session has ended. Sign in again.");
  const { error } = await supabase.from("impact_milestones").insert({
    idea_id: ideaId, kpi_key: kpi, baseline, target, actual, as_of: asOf, note: note || null, recorded_by: user.id,
  });
  if (error) return fail("We couldn't record that. Only the department's process owner or an admin can add milestones.");
  revalidatePath(`/staff/pilots/${ideaId}`);
  return { ok: true, message: "Milestone recorded." };
}

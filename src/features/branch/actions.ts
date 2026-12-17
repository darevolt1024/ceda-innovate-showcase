"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendEmailsSoon } from "@/lib/email/outbox";

/**
 * Branch-assisted submission (build spec section 2). Every step runs as the officer, so
 * RLS and the RPCs decide what is allowed: only a branch officer can start an assisted
 * draft, consent must be verified before submit_idea accepts it, and the claim token is
 * emailed by the database (we never show it).
 */

export type ActionResult = { error?: string; ok?: string };

const Citizen = z.object({
  idea_id: z.string().uuid().optional(),
  citizen_name: z.string().trim().min(2, "Enter the citizen's full name.").max(120),
  citizen_email: z.string().trim().email("Enter the citizen's email address, like name@example.com."),
  branch_id: z.string().uuid("Choose the branch you are at."),
  consent_read: z.literal("on", { message: "Read the consent text to the citizen and tick the box to confirm they agree." }),
  ai_consent: z.string().optional(),
});

/** Step 1 and 2: create the draft (if needed) and email the citizen a 6-digit code. */
export async function startAssisted(formData: FormData): Promise<ActionResult> {
  const parsed = Citizen.safeParse({
    idea_id: formData.get("idea_id") || undefined,
    citizen_name: formData.get("citizen_name"),
    citizen_email: formData.get("citizen_email"),
    branch_id: formData.get("branch_id"),
    consent_read: formData.get("consent_read") ?? undefined,
    ai_consent: formData.get("ai_consent") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in?next=/branch/new");

  let ideaId = v.idea_id;
  if (!ideaId) {
    const { data, error } = await supabase
      .from("ideas")
      .insert({ track_key: "citizen", is_assisted: true, owner_id: null, submitted_by: user.id, ai_opt_in: v.ai_consent === "on" })
      .select("id")
      .single();
    if (error || !data) return { error: "We couldn't start the draft. Only branch officers can submit for a citizen." };
    ideaId = data.id;
  }

  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("start_assisted_consent", {
    p_idea: ideaId,
    p_name: v.citizen_name,
    p_email: v.citizen_email,
    p_ai_consent: v.ai_consent === "on",
    p_branch: v.branch_id,
  });
  if (error) {
    // The draft exists, so send the officer to it; the consent step can be tried again there.
    if (!v.idea_id) redirect(`/branch/${ideaId}?error=consent`);
    return { error: error.message };
  }
  redirect(`/branch/${ideaId}`);
}

/** Sends a fresh code using the details already recorded. */
export async function resendCode(ideaId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: c } = await supabase
    .from("assisted_consents")
    .select("citizen_name, citizen_email, ai_consent, branch_id")
    .eq("idea_id", ideaId)
    .maybeSingle();
  if (!c) return { error: "Enter the citizen's details first." };
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("start_assisted_consent", {
    p_idea: ideaId,
    p_name: c.citizen_name,
    p_email: c.citizen_email,
    p_ai_consent: c.ai_consent,
    // Always set by startAssisted (the branch is a required field); null is passed through as SQL null.
    p_branch: c.branch_id as string,
  });
  if (error) return { error: error.message };
  return { ok: "We've emailed a new code. The old one no longer works." };
}

/** Step 3: the citizen reads the code out; the officer types it in. */
export async function verifyCode(ideaId: string, formData: FormData): Promise<ActionResult> {
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { error: "Enter all six digits the citizen received." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("verify_assisted_consent", { p_idea: ideaId, p_code: code });
  if (error) return { error: error.message };
  if (!data) return { error: "That code is wrong or has expired. Check it with the citizen, or send a new code." };
  revalidatePath(`/branch/${ideaId}`);
  redirect(`/branch/${ideaId}`);
}

const NUMBER_KINDS = new Set(["number", "money", "percent"]);
const toNumber = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s));

/** Step 4 and 5: save the idea, submit it, then email the citizen a claim invite. */
export async function submitAssisted(ideaId: string, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: idea } = await supabase.from("ideas").select("id, stage_key, is_assisted").eq("id", ideaId).maybeSingle();
  if (!idea || !idea.is_assisted) return { error: "We couldn't find this draft." };
  if (idea.stage_key !== "draft") return { error: "This idea has already been submitted." };

  const { data: fields } = await supabase
    .from("form_fields")
    .select("key, kind")
    .eq("track_key", "citizen")
    .eq("active", true);

  const answers: Record<string, string | number | boolean | null> = {};
  for (const f of fields ?? []) {
    const raw = String(formData.get(`a_${f.key}`) ?? "").trim();
    if (f.kind === "boolean") answers[f.key] = raw === "" ? null : raw === "yes";
    else if (NUMBER_KINDS.has(f.kind)) answers[f.key] = toNumber(raw);
    else answers[f.key] = raw.slice(0, 10000);
  }

  const isBusiness = String(formData.get("is_business") ?? "");
  const stage = String(formData.get("business_stage") ?? "");
  const pct = toNumber(String(formData.get("citizen_ownership_pct") ?? ""));
  const funding = toNumber(String(formData.get("funding_needed") ?? ""));

  const { error: saveError } = await supabase
    .from("ideas")
    .update({
      title: String(formData.get("title") ?? "").trim().slice(0, 200),
      summary: String(formData.get("summary") ?? "").trim().slice(0, 2000),
      answers,
      is_business: isBusiness === "" ? null : isBusiness === "yes",
      business_stage: isBusiness === "yes" && ["idea", "startup", "existing"].includes(stage) ? (stage as "idea" | "startup" | "existing") : null,
      citizen_ownership_pct: pct !== null && pct >= 0 && pct <= 100 ? pct : null,
      funding_needed: funding !== null && funding >= 0 ? funding : null,
      collateral_shortfall: formData.get("collateral_shortfall") === "on",
      wants_equity: formData.get("wants_equity") === "on",
    })
    .eq("id", ideaId);
  if (saveError) return { error: "We couldn't save the idea. Try again." };

  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error: submitError } = await supabase.rpc("submit_idea", { p_idea: ideaId });
  if (submitError) return { error: submitError.message };

  // The token goes only into the citizen's email (email_outbox). We never display it.
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error: inviteError } = await supabase.rpc("issue_claim_token", { p_idea: ideaId });
  revalidatePath("/branch");
  redirect(`/branch/${ideaId}?submitted=1${inviteError ? "&invite=failed" : ""}`);
}

/** Sends the claim invite again (a new link; the old one stops working). */
export async function resendInvite(ideaId: string): Promise<ActionResult> {
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("issue_claim_token", { p_idea: ideaId });
  if (error) return { error: error.message };
  return { ok: "We've emailed the citizen a new invite. The old link no longer works." };
}

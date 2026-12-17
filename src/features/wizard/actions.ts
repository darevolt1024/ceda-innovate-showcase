"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendEmailsSoon } from "@/lib/email/outbox";

// ---------------------------------------------------------------------------
// Start a new draft (step 1 on /portal/ideas/new)
// ---------------------------------------------------------------------------
export type CreateDraftState = { error?: string };

export async function createDraft(_prev: CreateDraftState, formData: FormData): Promise<CreateDraftState> {
  const track = String(formData.get("track") ?? "");
  const mode = String(formData.get("mode") ?? "open");
  const challengeId = mode === "challenge" ? String(formData.get("challenge_id") ?? "") : "";

  if (track !== "citizen" && track !== "staff") return { error: "Choose a track for your idea." };
  if (mode === "challenge" && !challengeId) return { error: "Choose the challenge you are answering, or pick Open idea." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in?next=/portal/ideas/new");

  if (challengeId) {
    const { data: ch } = await supabase
      .from("challenges")
      .select("id, track_key, status, closes_at")
      .eq("id", challengeId)
      .maybeSingle();
    if (!ch || ch.track_key !== track) return { error: "That challenge is not open on this track. Choose another, or pick Open idea." };
    if (ch.status !== "published" || new Date(ch.closes_at) < new Date()) {
      return { error: "That challenge has closed. You can still submit this as an open idea." };
    }
  }

  // RLS checks the rest: staff track only for verified staff, owner and submitter must be you.
  const { data, error } = await supabase
    .from("ideas")
    .insert({ track_key: track, challenge_id: challengeId || null, owner_id: user.id, submitted_by: user.id })
    .select("id")
    .single();
  if (error || !data) {
    return {
      error: track === "staff"
        ? "We couldn't start a staff idea. The Improve CEDA track is for verified CEDA staff accounts."
        : "We couldn't start your idea. Try again in a minute.",
    };
  }
  redirect(`/portal/ideas/${data.id}/edit`);
}

// ---------------------------------------------------------------------------
// Autosave
// ---------------------------------------------------------------------------
const AnswerValue = z.union([z.string().max(10000), z.number(), z.boolean(), z.null()]);

const Patch = z.object({
  title: z.string().max(200).optional(),
  summary: z.string().max(2000).optional(),
  answers: z.record(z.string().max(80), AnswerValue).optional(),
  is_business: z.boolean().nullable().optional(),
  business_stage: z.enum(["idea", "startup", "existing"]).nullable().optional(),
  citizen_ownership_pct: z.number().min(0).max(100).nullable().optional(),
  funding_needed: z.number().min(0).max(1e12).nullable().optional(),
  collateral_shortfall: z.boolean().optional(),
  wants_equity: z.boolean().optional(),
  ai_opt_in: z.boolean().optional(),
  award_consent: z.boolean().optional(),
});
export type DraftPatch = z.infer<typeof Patch>;

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string };

export async function saveDraft(ideaId: string, patch: DraftPatch): Promise<SaveResult> {
  const parsed = Patch.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "Some answers could not be saved. Check the highlighted fields." };

  const supabase = await createClient();
  // RLS allows this only for the owner (or the assisting officer) while the idea is a draft or in feedback.
  const { data, error } = await supabase
    .from("ideas")
    .update(parsed.data)
    .eq("id", ideaId)
    .select("updated_at");
  if (error || !data || data.length === 0) {
    return { ok: false, error: "Not saved. This idea can't be edited right now, or you are signed out." };
  }
  return { ok: true, savedAt: data[0].updated_at };
}

// ---------------------------------------------------------------------------
// Similar ideas (section 6: only your own earlier ideas and published awards)
// ---------------------------------------------------------------------------
export type SimilarIdea = { idea_id: string; ref: string; title: string; relation: string };

export async function findSimilar(ideaId: string): Promise<SimilarIdea[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("similar_ideas_for_submitter", { p_idea: ideaId });
  return (data ?? []).map((r) => ({ idea_id: r.idea_id, ref: r.ref, title: r.title, relation: r.relation }));
}

// ---------------------------------------------------------------------------
// Submit (or resubmit after CEDA asked for more information)
// ---------------------------------------------------------------------------
export type SubmitResult = { error: string };

export async function submitIdea(ideaId: string, changeNote: string | null): Promise<SubmitResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out. Sign in again, then submit." };

  const { data: idea } = await supabase.from("ideas").select("id, stage_key").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "We couldn't find this idea." };

  if (idea.stage_key === "feedback") {
    const note = (changeNote ?? "").trim();
    if (note.length === 0) return { error: "Tell CEDA what you changed before you resubmit." };
    if (note.length > 5000) return { error: "Keep the note about your changes under 5,000 characters." };

    // Avoid a duplicate note if the person presses Resubmit again after an error.
    const { data: lastQuestion } = await supabase
      .from("idea_messages").select("created_at")
      .eq("idea_id", ideaId).eq("kind", "info_request")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    let query = supabase.from("idea_messages").select("id")
      .eq("idea_id", ideaId).eq("kind", "resubmission_note").eq("body", note);
    if (lastQuestion) query = query.gt("created_at", lastQuestion.created_at);
    const { data: existing } = await query.limit(1);

    if (!existing || existing.length === 0) {
      const { error: noteError } = await supabase.from("idea_messages").insert({
        idea_id: ideaId, author_id: user.id, from_ceda: false, kind: "resubmission_note", body: note,
      });
      if (noteError) return { error: "We couldn't save your note about the changes. Try again." };
    }
  }

  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("submit_idea", { p_idea: ideaId });
  if (error) return { error: error.message };

  redirect(`/portal/ideas/${ideaId}?submitted=1`);
}

// ---------------------------------------------------------------------------
// Claim an idea a branch officer started for you (/portal/claim?token=...)
// ---------------------------------------------------------------------------
export type ClaimState = { error?: string };

export async function claimIdea(_prev: ClaimState, formData: FormData): Promise<ClaimState> {
  const token = String(formData.get("token") ?? "");
  if (!/^[0-9a-f]{48}$/.test(token)) return { error: "This invite link is not valid. Check that you opened the full link from the email." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/sign-in?next=${encodeURIComponent(`/portal/claim?token=${token}`)}`);

  const { data: ideaId, error } = await supabase.rpc("claim_assisted_idea", { p_token: token });
  if (error || !ideaId) return { error: error?.message ?? "We couldn't claim this idea. Try again." };
  redirect(`/portal/ideas/${ideaId}`);
}

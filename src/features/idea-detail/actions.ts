"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendEmailsSoon } from "@/lib/email/outbox";
import { DISTRICT_ERROR, MOBILE_ERROR, OMANG_ERROR, toBotswanaMobile, toOmang } from "@/features/auth/schemas";
import { toDistrict } from "@/lib/districts";

/** What every form in this area gets back: an error to show, or a short success message. */
export type FormState = { error?: string; ok?: string };

function ideaPath(ideaId: string) {
  return `/portal/ideas/${ideaId}`;
}

function text(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim() : "";
}

// ---------------------------------------------------------------------------
// Idea detail
// ---------------------------------------------------------------------------

/** Innovator replies in the secure thread. RLS only allows this on your own idea. */
export async function sendMessage(_prev: FormState, formData: FormData): Promise<FormState> {
  const ideaId = text(formData, "idea_id");
  const body = text(formData, "body");
  if (body.length === 0) return { error: "Write a message before you send it." };
  if (body.length > 5000) return { error: "Your message is too long. Keep it under 5,000 characters." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Your session has ended. Sign in again to send messages." };

  const { error } = await supabase.from("idea_messages").insert({
    idea_id: ideaId, author_id: user.id, from_ceda: false, kind: "message", body,
  });
  if (error) return { error: "We couldn't send your message. Please try again." };

  revalidatePath(ideaPath(ideaId));
  return { ok: "Message sent to the CEDA team." };
}

export async function withdrawIdea(_prev: FormState, formData: FormData): Promise<FormState> {
  const ideaId = text(formData, "idea_id");
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("withdraw_idea", { p_idea: ideaId });
  if (error) return { error: error.message };
  revalidatePath(ideaPath(ideaId));
  return { ok: "Your idea has been withdrawn." };
}

export async function requestAppeal(_prev: FormState, formData: FormData): Promise<FormState> {
  const ideaId = text(formData, "idea_id");
  const groundsType = text(formData, "grounds_type");
  const grounds = text(formData, "grounds");
  if (groundsType !== "new_information" && groundsType !== "process_not_followed") {
    return { error: "Choose why you are asking for a review." };
  }
  if (grounds.length < 20) {
    return { error: "Tell us a little more: your grounds need at least 20 characters." };
  }
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("request_appeal", { p_idea: ideaId, p_grounds_type: groundsType, p_grounds: grounds });
  if (error) return { error: error.message };
  revalidatePath(ideaPath(ideaId));
  return { ok: "Your review request has been sent." };
}

export async function markHandedOff(_prev: FormState, formData: FormData): Promise<FormState> {
  const ideaId = text(formData, "idea_id");
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("mark_handed_off", { p_idea: ideaId });
  if (error) return { error: error.message };
  revalidatePath(ideaPath(ideaId));
  return { ok: "Thanks. We've noted that you applied at online.ceda.co.bw." };
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export async function markAllRead(): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id).is("read_at", null);
  revalidatePath("/portal/notifications");
}

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const fullName = text(formData, "full_name");
  const phone = toBotswanaMobile(text(formData, "phone"));
  const district = toDistrict(formData.get("district"));
  const omang = toOmang(text(formData, "omang"));
  if (fullName.length < 2) return { error: "Enter your full name (at least 2 characters)." };
  if (fullName.length > 120) return { error: "Your name is too long. Keep it under 120 characters." };
  if (!phone) return { error: MOBILE_ERROR };
  if (!district) return { error: DISTRICT_ERROR };
  if (!omang) return { error: OMANG_ERROR };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Your session has ended. Sign in again." };
  const [{ error }, { error: omangErr }] = await Promise.all([
    supabase.from("profiles").update({ full_name: fullName, phone, district }).eq("id", user.id),
    supabase.from("omang_numbers").upsert({ user_id: user.id, omang, updated_at: new Date().toISOString() }),
  ]);
  if (error || omangErr) return { error: "We couldn't save your details. Please try again." };
  revalidatePath("/portal/account");
  return { ok: "Your details are saved." };
}

export async function updateSubscriptions(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Your session has ended. Sign in again." };
  const { error } = await supabase.from("subscriptions").upsert({
    user_id: user.id,
    email_status_updates: formData.get("email_status_updates") === "on",
    email_new_challenges: formData.get("email_new_challenges") === "on",
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: "We couldn't save your alert settings. Please try again." };
  revalidatePath("/portal/account");
  return { ok: "Your alert settings are saved." };
}

export async function requestDeletion(_prev: FormState, formData: FormData): Promise<FormState> {
  const note = text(formData, "note").slice(0, 1000);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Your session has ended. Sign in again." };
  const { data: open } = await supabase.from("dsr_requests").select("id").eq("user_id", user.id)
    .eq("kind", "deletion").eq("status", "open").maybeSingle();
  if (open) return { ok: "We already have your deletion request. We'll confirm within 30 days." };
  const { error } = await supabase.from("dsr_requests").insert({ user_id: user.id, kind: "deletion", note: note || null });
  if (error) return { error: "We couldn't record your request. Please try again, or contact the Innovation Unit." };
  revalidatePath("/portal/account");
  return { ok: "We've received your request. We'll confirm within 30 days." };
}

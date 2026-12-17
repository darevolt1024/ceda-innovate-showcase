import { createClient } from "@/lib/supabase/server";

/**
 * "Download my data": everything we hold about the signed-in user, as JSON.
 * Uses the user's own client, so RLS limits it to their rows.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return new Response("Sign in to download your data.", { status: 401 });

  const { data: ideas } = await supabase.from("ideas")
    .select("id, ref, track_key, challenge_id, title, summary, answers, is_business, business_stage, citizen_ownership_pct, funding_needed, stage_key, current_version, submitted_at, created_at, updated_at")
    .eq("owner_id", user.id).order("created_at");
  const ideaIds = (ideas ?? []).map((i) => i.id);

  const [profile, versions, receipts, messages, consents, subscriptions, requests, omang] = await Promise.all([
    supabase.from("profiles").select("full_name, email, phone, district, locale, ai_opt_in, created_at").eq("id", user.id).maybeSingle(),
    ideaIds.length ? supabase.from("idea_versions").select("idea_id, version_no, title, summary, answers, facts, created_at").in("idea_id", ideaIds).order("version_no") : Promise.resolve({ data: [] }),
    ideaIds.length ? supabase.from("idea_receipts").select("id, idea_id, version_no, sha256, issued_at").in("idea_id", ideaIds).order("issued_at") : Promise.resolve({ data: [] }),
    ideaIds.length ? supabase.from("idea_messages").select("idea_id, from_ceda, kind, body, created_at").in("idea_id", ideaIds).order("created_at") : Promise.resolve({ data: [] }),
    supabase.from("consents").select("purpose, version, granted, created_at").eq("user_id", user.id).order("created_at"),
    supabase.from("subscriptions").select("email_status_updates, email_new_challenges, updated_at").eq("user_id", user.id).maybeSingle(),
    supabase.from("dsr_requests").select("kind, status, created_at, closed_at").eq("user_id", user.id).order("created_at"),
    supabase.from("omang_numbers").select("omang, updated_at").eq("user_id", user.id).maybeSingle(),
  ]);

  // Record that an export happened (no content), for the data-protection log.
  await supabase.rpc("log_event", { p_action: "data_export" });

  const body = {
    exported_at: new Date().toISOString(),
    note: "Your data from CEDA Innovate. Messages from CEDA show as from_ceda = true; staff names are not included.",
    account: { id: user.id, email: user.email ?? null },
    profile: profile.data,
    omang: omang.data,
    alert_subscriptions: subscriptions.data,
    consents: consents.data ?? [],
    ideas: ideas ?? [],
    idea_versions: versions.data ?? [],
    receipts: receipts.data ?? [],
    messages: messages.data ?? [],
    data_requests: requests.data ?? [],
  };

  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ceda-innovate-my-data.json"`,
      "Cache-Control": "no-store",
    },
  });
}

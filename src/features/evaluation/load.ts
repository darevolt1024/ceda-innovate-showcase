import "server-only";
import { createClient } from "@/lib/supabase/server";
import { TRACK_LABEL } from "@/lib/format";
import type { Attachment, IdeaVersion } from "./idea-read";
import type { Scorecard } from "./scorecard";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Everything a staff reader needs about one idea, read as the signed-in user (RLS decides).
 * Returns null when the user cannot see the idea. Never selects owner or submitter identity.
 */
export async function loadIdeaForStaff(supabase: Supabase, ideaId: string) {
  const { data: idea } = await supabase
    .from("ideas")
    .select("id, ref, track_key, stage_key, current_version, challenge_id, info_loops, department_id, ai_opt_in")
    .eq("id", ideaId)
    .maybeSingle();
  if (!idea) return null;

  const [{ data: versions }, { data: fields }, { data: attachments }, { data: challenge }, { data: department }] = await Promise.all([
    supabase
      .from("idea_versions")
      .select("version_no, title, summary, answers, facts")
      .eq("idea_id", ideaId)
      .order("version_no", { ascending: false })
      .limit(2),
    supabase.from("form_fields").select("key, label, kind").eq("track_key", idea.track_key).order("step").order("position"),
    supabase.from("attachments").select("id, filename, size_bytes").eq("idea_id", ideaId).eq("scan_status", "clean").order("created_at"),
    idea.challenge_id ? supabase.from("challenges").select("title").eq("id", idea.challenge_id).maybeSingle() : Promise.resolve({ data: null }),
    idea.department_id ? supabase.from("departments").select("name").eq("id", idea.department_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const toVersion = (v: NonNullable<typeof versions>[number]): IdeaVersion => ({
    title: v.title,
    summary: v.summary,
    answers: (v.answers ?? {}) as Record<string, unknown>,
    facts: (v.facts ?? {}) as Record<string, unknown>,
  });
  const current = versions?.[0] ? toVersion(versions[0]) : null;
  const previous = versions?.[1] ? toVersion(versions[1]) : null;
  const fieldList = fields ?? [];

  // Which answers changed since the last version (labels only), for resubmissions.
  const changed: string[] = [];
  if (current && previous) {
    if (current.title !== previous.title) changed.push("Title");
    if (current.summary !== previous.summary) changed.push("Summary");
    for (const f of fieldList) {
      if (String(current.answers[f.key] ?? "") !== String(previous.answers[f.key] ?? "")) changed.push(f.label);
    }
  }

  const context = [
    TRACK_LABEL[idea.track_key] ?? idea.track_key,
    challenge ? `answers the "${challenge.title}" challenge` : "open idea",
    department ? `${department.name} department` : null,
  ].filter(Boolean).join(" · ");

  return {
    idea,
    version: current,
    versionNo: versions?.[0]?.version_no ?? idea.current_version,
    changed,
    fields: fieldList,
    attachments: (attachments ?? []) as Attachment[],
    context,
  };
}

export async function loadScorecard(supabase: Supabase, ideaId: string): Promise<Scorecard | null> {
  const { data, error } = await supabase.rpc("idea_scorecard", { p_idea: ideaId });
  if (error || !data) return null;
  return data as unknown as Scorecard;
}

export async function loadSimilar(supabase: Supabase, ideaId: string) {
  const { data, error } = await supabase.rpc("similar_ideas_for_staff", { p_idea: ideaId });
  if (error) return [];
  return data ?? [];
}

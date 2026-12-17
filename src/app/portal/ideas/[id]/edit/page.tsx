import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Wizard } from "@/features/wizard/wizard";
import type { Attachment, FieldKind, FormField, RequiredDoc, WizardIdea } from "@/features/wizard/types";

export const metadata: Metadata = { title: "Edit your idea" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** form_fields.options may be ["A","B"] or [{ value, label }]. We use the label text. */
function toOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((o) => (typeof o === "string" ? o : o && typeof o === "object" && "label" in o ? String((o as { label: unknown }).label) : ""))
    .filter(Boolean);
}

export default async function EditIdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireUser(`/portal/ideas/${id}/edit`);
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  // RLS: only the owner (or the assisting branch officer) gets a row back.
  const { data: idea } = await supabase
    .from("ideas")
    .select("id, ref, track_key, stage_key, is_assisted, owner_id, challenge_id, title, summary, answers, is_business, business_stage, citizen_ownership_pct, funding_needed, collateral_shortfall, wants_equity, ai_opt_in, award_consent, updated_at")
    .eq("id", id)
    .maybeSingle();
  if (!idea) notFound();
  if (idea.stage_key !== "draft" && idea.stage_key !== "feedback") redirect(`/portal/ideas/${id}`);

  const [{ data: challenge }, { data: fieldRows }, { data: docRows }, { data: attRows }, { data: question }] = await Promise.all([
    idea.challenge_id
      ? supabase.from("challenges").select("title, closes_at").eq("id", idea.challenge_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("form_fields").select("key, label, help, kind, options, required, step, position")
      .eq("track_key", idea.track_key).eq("active", true).order("step").order("position"),
    supabase.from("required_documents").select("id, label, help, required")
      .eq("track_key", idea.track_key).eq("active", true).order("position"),
    supabase.from("attachments").select("id, filename, size_bytes, scan_status, scan_reason, required_document_id")
      .eq("idea_id", id).order("created_at"),
    idea.stage_key === "feedback"
      ? supabase.from("idea_messages").select("body, created_at").eq("idea_id", id).eq("kind", "info_request")
          .order("created_at", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const fields: FormField[] = (fieldRows ?? []).map((f) => ({
    key: f.key,
    label: f.label,
    help: f.help,
    kind: f.kind as FieldKind,
    options: toOptions(f.options),
    required: f.required,
    step: f.step,
  }));
  const docs: RequiredDoc[] = docRows ?? [];
  const attachments = (attRows ?? []) as Attachment[];
  const answers = idea.answers && typeof idea.answers === "object" && !Array.isArray(idea.answers) ? (idea.answers as Record<string, unknown>) : {};

  const wizardIdea: WizardIdea = {
    id: idea.id,
    ref: idea.ref,
    track_key: idea.track_key as "citizen" | "staff",
    stage_key: idea.stage_key,
    is_assisted: idea.is_assisted,
    title: idea.title,
    summary: idea.summary,
    answers,
    is_business: idea.is_business,
    business_stage: idea.business_stage,
    citizen_ownership_pct: idea.citizen_ownership_pct,
    funding_needed: idea.funding_needed,
    collateral_shortfall: idea.collateral_shortfall,
    wants_equity: idea.wants_equity,
    ai_opt_in: idea.ai_opt_in,
    award_consent: idea.award_consent,
    updated_at: idea.updated_at,
  };

  return (
    <Wizard
      idea={wizardIdea}
      challenge={challenge ?? null}
      fields={fields}
      docs={docs}
      initialAttachments={attachments}
      question={question ?? null}
      userId={session.userId}
    />
  );
}

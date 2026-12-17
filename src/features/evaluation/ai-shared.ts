import "server-only";
import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { createAdminClient } from "@/lib/supabase/admin";

/** Model for the Evaluator Brief and the Submission Coach (build spec section 5). */
export const AI_MODEL = "claude-sonnet-5-5";

/** What every AI route returns when it cannot help. The workflow carries on without it. */
export const UNAVAILABLE = { unavailable: true, message: "AI assistant unavailable, you can continue." } as const;

/** Returns a client, or null when no key is configured (local dev, or AI switched off). */
export function getAnthropic(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 });
}

/**
 * Remove personal details before any text leaves the platform:
 * emails, Botswana phone numbers (+267 or 7x mobile numbers), 9-digit Omang numbers,
 * the words after "my name is", and every known name (the owner, an assisted citizen) and each part of it.
 * Returns the cleaned text and how many things were replaced.
 */
export function redact(input: string, knownNames: string[] = []): { text: string; count: number } {
  let count = 0;
  const swap = (label: string) => () => {
    count += 1;
    return label;
  };
  let text = input;
  text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, swap("[email removed]"));
  text = text.replace(/(?:\+|00)267[\s-]?\d(?:[\s-]?\d){6,7}/g, swap("[phone removed]"));
  text = text.replace(/\b7\d(?:[\s-]?\d){6}\b/g, swap("[phone removed]"));
  text = text.replace(/\b\d{9}\b/g, swap("[ID number removed]"));
  text = text.replace(/([Mm]y [Nn]ame [Ii]s)\s+([A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){0,2})/g, (_m, lead: string) => {
    count += 1;
    return `${lead} [name removed]`;
  });
  // Full names first, then each part of them (2+ letters), longest first so "Molefe" is not left behind.
  const parts = new Set<string>();
  for (const n of knownNames) {
    const full = n.trim();
    if (full.length >= 2) parts.add(full);
    for (const p of full.split(/\s+/)) if (p.length >= 2) parts.add(p);
  }
  for (const p of [...parts].sort((a, b) => b.length - a.length)) {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    text = text.replace(new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "giu"), swap("[name removed]"));
  }
  return { text, count };
}

/**
 * Real names linked to an idea: the owner's profile name and, for branch-assisted ideas, the citizen's name.
 * Uses the system client, so call it only after the user's own access check has passed.
 */
export async function knownNamesForIdea(ideaId: string): Promise<string[]> {
  const admin = createAdminClient();
  const { data: idea } = await admin.from("ideas").select("owner_id, submitted_by").eq("id", ideaId).maybeSingle();
  const names: string[] = [];
  const ids = [idea?.owner_id, idea?.submitted_by].filter((x): x is string => !!x);
  if (ids.length) {
    const { data: profiles } = await admin.from("profiles").select("full_name").in("id", ids);
    for (const p of profiles ?? []) if (p.full_name) names.push(p.full_name);
  }
  const { data: consents } = await admin.from("assisted_consents").select("citizen_name").eq("idea_id", ideaId);
  for (const c of consents ?? []) if (c.citizen_name) names.push(c.citizen_name);
  return names;
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** One row in ai_usage_log per call. Hashes and counts only, never the prompt. */
export async function logAiUsage(row: {
  feature: string;
  userId: string;
  ideaId: string | null;
  inputSha256: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs?: number | null;
  redactions: number;
  outcome: string;
}) {
  // ai_usage_log has no client insert policy, so the system writes it after the access check.
  const admin = createAdminClient();
  await admin.from("ai_usage_log").insert({
    feature: row.feature,
    model: AI_MODEL,
    user_id: row.userId,
    idea_id: row.ideaId,
    input_sha256: row.inputSha256,
    input_tokens: row.inputTokens ?? null,
    output_tokens: row.outputTokens ?? null,
    latency_ms: row.latencyMs ?? null,
    redactions: row.redactions,
    outcome: row.outcome,
  });
}

type FormField = { key: string; label: string };

/**
 * The idea as plain text, in the order the form asks it. `plain` is the values only
 * (used for the quote check); `labelled` adds the question labels (sent to the model).
 */
export function ideaText(
  idea: { title: string; summary: string; answers: Record<string, unknown> },
  fields: FormField[],
): { plain: string; labelled: string } {
  const parts: { label: string; value: string }[] = [
    { label: "Title", value: idea.title },
    { label: "Summary", value: idea.summary },
  ];
  const seen = new Set<string>();
  for (const f of fields) {
    const v = idea.answers[f.key];
    seen.add(f.key);
    if (v !== null && v !== undefined && String(v).trim() !== "") parts.push({ label: f.label, value: String(v) });
  }
  // Answers to fields that were later switched off still belong to the submission.
  for (const [k, v] of Object.entries(idea.answers)) {
    if (!seen.has(k) && v !== null && v !== undefined && String(v).trim() !== "") parts.push({ label: k, value: String(v) });
  }
  return {
    plain: parts.map((p) => p.value).join("\n\n"),
    labelled: parts.map((p) => `${p.label}:\n${p.value}`).join("\n\n"),
  };
}

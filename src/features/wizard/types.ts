/** Shapes passed from the edit page (server) to the wizard (client). */

export type FieldKind = "text" | "textarea" | "number" | "select" | "boolean" | "money" | "percent";

export type FormField = {
  key: string;
  label: string;
  help: string | null;
  kind: FieldKind;
  options: string[];
  required: boolean;
  step: number; // 1-6, as stored in form_fields
};

export type RequiredDoc = { id: string; label: string; help: string | null; required: boolean };

export type Attachment = {
  id: string;
  filename: string;
  size_bytes: number;
  scan_status: "pending" | "clean" | "rejected";
  scan_reason: string | null;
  required_document_id: string | null;
};

export type WizardIdea = {
  id: string;
  ref: string;
  track_key: "citizen" | "staff";
  stage_key: string;
  is_assisted: boolean;
  title: string;
  summary: string;
  answers: Record<string, unknown>;
  is_business: boolean | null;
  business_stage: string | null;
  citizen_ownership_pct: number | null;
  funding_needed: number | null;
  collateral_shortfall: boolean;
  wants_equity: boolean;
  ai_opt_in: boolean;
  award_consent: boolean;
  updated_at: string;
};

export type WizardChallenge = { title: string; closes_at: string } | null;
export type CedaQuestion = { body: string; created_at: string } | null;

export const STEPS = ["Track and challenge", "The problem", "Your idea", "Impact", "Team and money", "Documents and review"];

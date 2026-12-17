import { z } from "zod";

/**
 * Configuration areas that share one list page and one edit form.
 * Each entry says which table it edits, its primary key and its fields.
 * Special screens (users, hours and holidays, AI and settings) have their own pages.
 */

export type FieldKind = "text" | "textarea" | "number" | "checkbox" | "select" | "datetime" | "json";

export type Field = {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
  /** Fill the select from the departments table at render time. */
  optionsFrom?: "departments";
  /** Can be set when creating, then shown read-only (keys that other records point to). */
  createOnly?: boolean;
  min?: number;
  max?: number;
  /** Which JSON shape to accept. */
  json?: "pathway_conditions" | "string_array";
};

export type Resource = {
  key: string; // URL segment
  table: string;
  pk: string;
  title: string;
  singular: string;
  description: string;
  fields: Field[];
  listColumns: string[];
  orderBy: { column: string; ascending: boolean }[];
};

const TRACKS = [
  { value: "citizen", label: "Grow Botswana (citizens)" },
  { value: "staff", label: "Improve CEDA (staff)" },
];

export const PATHWAY_CONDITION_HELP =
  "A JSON object. All keys are optional and every key you add must hold. Allowed keys: " +
  "is_business (true/false), business_stage (list of \"idea\", \"startup\", \"existing\"), funding_min (number), " +
  "funding_max (number), collateral_shortfall (true/false), wants_equity (true/false), challenge_priority (text), " +
  "needs_finance (true/false). Example: {\"business_stage\": [\"startup\"], \"funding_max\": 150000}. Use {} to match every idea on the track.";

export const RESOURCES: Resource[] = [
  {
    key: "challenges", table: "challenges", pk: "id", title: "Challenges", singular: "challenge",
    description: "Time-boxed problems CEDA invites ideas for. Only published challenges appear to the public.",
    listColumns: ["title", "track_key", "status", "closes_at"],
    orderBy: [{ column: "closes_at", ascending: false }],
    fields: [
      { name: "title", label: "Title", kind: "text", required: true },
      { name: "track_key", label: "Track", kind: "select", required: true, options: TRACKS },
      { name: "problem", label: "The problem", kind: "textarea", required: true, help: "Plain words: what's wrong today and who it affects." },
      { name: "priority_link", label: "CEDA priority it serves", kind: "text" },
      { name: "success_measure", label: "How we'll measure success", kind: "text" },
      { name: "opens_at", label: "Opens (Gaborone time)", kind: "datetime" },
      { name: "closes_at", label: "Closes (Gaborone time)", kind: "datetime", required: true },
      { name: "status", label: "Status", kind: "select", required: true, options: [
        { value: "draft", label: "Draft (only admins see it)" }, { value: "published", label: "Published" }, { value: "closed", label: "Closed" }] },
      { name: "owner_department_id", label: "Owning department", kind: "select", optionsFrom: "departments" },
    ],
  },
  {
    key: "form-fields", table: "form_fields", pk: "id", title: "Form fields", singular: "form field",
    description: "The questions in the submission form, per track. Changes apply to new drafts straight away.",
    listColumns: ["label", "track_key", "step", "kind", "required", "active"],
    orderBy: [{ column: "track_key", ascending: true }, { column: "step", ascending: true }, { column: "position", ascending: true }],
    fields: [
      { name: "track_key", label: "Track", kind: "select", required: true, options: TRACKS },
      { name: "key", label: "Key", kind: "text", required: true, createOnly: true, help: "Lower case with underscores, e.g. jobs_now. Saved answers use it, so it can't change later." },
      { name: "label", label: "Question", kind: "text", required: true },
      { name: "help", label: "Help text", kind: "textarea" },
      { name: "kind", label: "Answer type", kind: "select", required: true, options: [
        { value: "text", label: "Short text" }, { value: "textarea", label: "Long text" }, { value: "number", label: "Number" },
        { value: "select", label: "Choose from a list" }, { value: "boolean", label: "Yes or no" }, { value: "money", label: "Amount in pula" },
        { value: "percent", label: "Percentage" }] },
      { name: "options", label: "Choices (for “Choose from a list”)", kind: "json", json: "string_array", help: "A JSON list of choices, e.g. [\"Farming\", \"Retail\"]. Leave empty for other answer types." },
      { name: "required", label: "Answer required", kind: "checkbox" },
      { name: "step", label: "Wizard step (1 to 6)", kind: "number", required: true, min: 1, max: 6 },
      { name: "position", label: "Order within the step", kind: "number", required: true, min: 0 },
      { name: "active", label: "Active (shown in the form)", kind: "checkbox" },
    ],
  },
  {
    key: "required-documents", table: "required_documents", pk: "id", title: "Required documents", singular: "document",
    description: "Documents innovators are asked to upload, per track.",
    listColumns: ["label", "track_key", "required", "active"],
    orderBy: [{ column: "track_key", ascending: true }, { column: "position", ascending: true }],
    fields: [
      { name: "track_key", label: "Track", kind: "select", required: true, options: TRACKS },
      { name: "label", label: "Document", kind: "text", required: true },
      { name: "help", label: "Help text", kind: "textarea" },
      { name: "required", label: "Must be uploaded before submitting", kind: "checkbox" },
      { name: "position", label: "Order", kind: "number", required: true, min: 0 },
      { name: "active", label: "Active", kind: "checkbox" },
    ],
  },
  {
    key: "criteria", table: "criteria", pk: "key", title: "Evaluation criteria", singular: "criterion",
    description: "What evaluators score, from 1 to 5, and how much each counts. Active weights should total 100.",
    listColumns: ["label", "weight", "position", "active"],
    orderBy: [{ column: "position", ascending: true }],
    fields: [
      { name: "key", label: "Key", kind: "text", required: true, createOnly: true, help: "Lower case with underscores. Scores point to it, so it can't change later." },
      { name: "label", label: "Name", kind: "text", required: true },
      { name: "description", label: "What evaluators look for", kind: "textarea", required: true },
      { name: "weight", label: "Weight (%)", kind: "number", required: true, min: 0, max: 100 },
      { name: "position", label: "Order", kind: "number", required: true, min: 0 },
      { name: "active", label: "Active", kind: "checkbox" },
    ],
  },
  {
    key: "pathway-rules", table: "pathway_rules", pk: "id", title: "Pathway rules", singular: "pathway rule",
    description: "The rules that recommend a next step for an approved idea. Lower priority numbers are checked first. The committee always confirms the result.",
    listColumns: ["priority", "route_label", "kind", "track_key", "active"],
    orderBy: [{ column: "priority", ascending: true }],
    fields: [
      { name: "priority", label: "Priority", kind: "number", required: true, min: 0, help: "Lower numbers are checked first." },
      { name: "kind", label: "Kind", kind: "select", required: true, options: [
        { value: "primary", label: "Primary route (the first match wins)" }, { value: "added", label: "Added route (up to two can be added)" }] },
      { name: "track_key", label: "Track", kind: "select", options: TRACKS, help: "Leave empty to apply to both tracks." },
      { name: "conditions", label: "Conditions", kind: "json", json: "pathway_conditions", required: true, help: PATHWAY_CONDITION_HELP },
      { name: "route_key", label: "Route key", kind: "text", required: true, help: "Short code, e.g. mabogo_dinku." },
      { name: "route_label", label: "Route name shown to people", kind: "text", required: true },
      { name: "explanation", label: "Why this rule fired (plain words)", kind: "textarea", required: true },
      { name: "active", label: "Active", kind: "checkbox" },
    ],
  },
  {
    key: "decline-reasons", table: "decline_reasons", pk: "code", title: "Decline reasons", singular: "decline reason",
    description: "The structured reasons the committee picks from when it declines an idea.",
    listColumns: ["label", "code", "active"],
    orderBy: [{ column: "label", ascending: true }],
    fields: [
      { name: "code", label: "Code", kind: "text", required: true, createOnly: true, help: "Lower case with underscores. Decisions point to it, so it can't change later." },
      { name: "label", label: "Reason", kind: "text", required: true },
      { name: "suggested_next_step", label: "Suggested next step for the innovator", kind: "textarea", required: true },
      { name: "needs_public_source", label: "Committee must cite a public source", kind: "checkbox" },
      { name: "active", label: "Active", kind: "checkbox" },
    ],
  },
  {
    key: "pages", table: "cms_pages", pk: "slug", title: "Pages", singular: "page",
    description: "Public pages such as About, Support, Privacy and Terms. The body is written in Markdown.",
    listColumns: ["title", "slug", "published", "updated_at"],
    orderBy: [{ column: "title", ascending: true }],
    fields: [
      { name: "slug", label: "Web address", kind: "text", required: true, createOnly: true, help: "Lower case letters, numbers and dashes, e.g. support." },
      { name: "title", label: "Title", kind: "text", required: true },
      { name: "body_md", label: "Body (Markdown)", kind: "textarea", required: true, help: "Use # for headings, - for lists and a blank line between paragraphs." },
      { name: "published", label: "Published", kind: "checkbox" },
    ],
  },
  {
    key: "faqs", table: "faqs", pk: "id", title: "FAQs", singular: "question",
    description: "Questions and answers on the Help page. The after-hours assistant answers only from published FAQs.",
    listColumns: ["question", "category", "position", "published"],
    orderBy: [{ column: "category", ascending: true }, { column: "position", ascending: true }],
    fields: [
      { name: "category", label: "Category", kind: "text", required: true },
      { name: "question", label: "Question", kind: "text", required: true },
      { name: "answer_md", label: "Answer (Markdown)", kind: "textarea", required: true },
      { name: "position", label: "Order", kind: "number", required: true, min: 0 },
      { name: "published", label: "Published", kind: "checkbox" },
    ],
  },
  {
    key: "regulators", table: "regulators", pk: "id", title: "Regulators", singular: "regulator",
    description: "Contacts for licences and permits, shown on the Help page.",
    listColumns: ["name", "abbreviation", "position"],
    orderBy: [{ column: "position", ascending: true }],
    fields: [
      { name: "name", label: "Name", kind: "text", required: true },
      { name: "abbreviation", label: "Abbreviation", kind: "text" },
      { name: "remit", label: "What they handle", kind: "textarea", required: true },
      { name: "phone", label: "Phone", kind: "text" },
      { name: "email", label: "Email", kind: "text" },
      { name: "website", label: "Website", kind: "text" },
      { name: "position", label: "Order", kind: "number", required: true, min: 0 },
    ],
  },
  {
    key: "support-sla", table: "support_sla", pk: "id", title: "Support response times", singular: "response time",
    description: "Turnaround targets shown on the Support page.",
    listColumns: ["severity", "first_response", "resolution_target", "position"],
    orderBy: [{ column: "position", ascending: true }],
    fields: [
      { name: "severity", label: "Severity", kind: "text", required: true },
      { name: "example", label: "Example", kind: "textarea", required: true },
      { name: "first_response", label: "First response", kind: "text", required: true },
      { name: "resolution_target", label: "Resolution target", kind: "text", required: true },
      { name: "position", label: "Order", kind: "number", required: true, min: 0 },
    ],
  },
  {
    key: "kpis", table: "kpis", pk: "key", title: "Impact measures (KPIs)", singular: "measure",
    description: "The measures pilot and outcome milestones are recorded against. They feed the impact report.",
    listColumns: ["label", "track_key", "unit", "direction"],
    orderBy: [{ column: "track_key", ascending: true }, { column: "label", ascending: true }],
    fields: [
      { name: "key", label: "Key", kind: "text", required: true, createOnly: true, help: "Lower case with underscores. Milestones point to it, so it can't change later." },
      { name: "track_key", label: "Track", kind: "select", required: true, options: TRACKS },
      { name: "label", label: "Name", kind: "text", required: true },
      { name: "unit", label: "Unit", kind: "select", required: true, options: [
        { value: "hours", label: "Hours" }, { value: "BWP", label: "Pula (BWP)" }, { value: "jobs", label: "Jobs" },
        { value: "%", label: "Percent" }, { value: "days", label: "Days" }, { value: "people", label: "People" }] },
      { name: "direction", label: "Better when it goes", kind: "select", required: true, options: [
        { value: "up", label: "Up" }, { value: "down", label: "Down" }] },
    ],
  },
];

export function findResource(key: string): Resource | undefined {
  return RESOURCES.find((r) => r.key === key);
}

// ---------------------------------------------------------------------------
// Validation: read raw form values, then check them with zod.
// ---------------------------------------------------------------------------

const KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const pathwayConditions = z
  .object({
    is_business: z.boolean(),
    business_stage: z.array(z.enum(["idea", "startup", "existing"])),
    funding_min: z.number().min(0),
    funding_max: z.number().min(0),
    collateral_shortfall: z.boolean(),
    wants_equity: z.boolean(),
    challenge_priority: z.string().min(1),
    needs_finance: z.boolean(),
  })
  .partial()
  .strict();

function schemaFor(f: Field): z.ZodType {
  const req = `${f.label} is required.`;
  switch (f.kind) {
    case "checkbox":
      return z.boolean();
    case "number": {
      let n = z.number({ error: `${f.label} must be a number.` });
      if (f.min !== undefined) n = n.min(f.min, `${f.label} must be at least ${f.min}.`);
      if (f.max !== undefined) n = n.max(f.max, `${f.label} must be at most ${f.max}.`);
      return f.required ? n : n.nullable();
    }
    case "json": {
      const shape = f.json === "pathway_conditions"
        ? pathwayConditions
        : z.array(z.string().min(1), { error: `${f.label} must be a JSON list of text, e.g. ["A", "B"].` });
      if (f.required) return z.custom((v) => v !== undefined && v !== null, req).pipe(shape);
      return shape.nullable();
    }
    case "datetime":
      return f.required ? z.string({ error: req }).min(1, req) : z.string().nullable();
    case "select": {
      const values = f.options?.map((o) => o.value);
      const s = values ? z.enum(values as [string, ...string[]], { error: `Choose a ${f.label.toLowerCase()}.` }) : z.uuid(`Choose a ${f.label.toLowerCase()}.`);
      return f.required ? s : s.nullable();
    }
    default: {
      let s = z.string().trim().max(f.kind === "textarea" ? 20000 : 300, `${f.label} is too long.`);
      if (f.name === "key" || f.name === "code") s = s.regex(KEY_PATTERN, "Use lower case letters, numbers and underscores, starting with a letter.");
      if (f.name === "slug") s = s.regex(SLUG_PATTERN, "Use lower case letters, numbers and dashes.");
      if (f.name === "email") return z.union([z.literal(""), z.email("Enter a valid email address.")]).transform((v) => v || null);
      if (f.required) return s.min(1, req);
      return s.transform((v) => v || null);
    }
  }
}

/** A datetime-local value ("2026-12-11T17:00") is Gaborone time; store it as UTC. */
function gaboroneToIso(raw: string): string | null {
  const d = new Date(`${raw}:00+02:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function rawValue(f: Field, formData: FormData): unknown {
  const raw = formData.get(f.name);
  const text = typeof raw === "string" ? raw.trim() : "";
  switch (f.kind) {
    case "checkbox":
      return raw === "on";
    case "number":
      return text === "" ? null : Number(text);
    case "json":
      if (text === "") return null;
      try { return JSON.parse(text); } catch { return "__invalid_json__"; }
    case "datetime":
      return text === "" ? null : gaboroneToIso(text) ?? "__invalid_date__";
    case "select":
      return text === "" ? null : text;
    default:
      return typeof raw === "string" ? raw : "";
  }
}

/** Validate a submitted form for a resource. Returns either clean values or field errors. */
export function parseResourceForm(resource: Resource, formData: FormData, isNew: boolean):
  { ok: true; values: Record<string, unknown> } | { ok: false; fieldErrors: Record<string, string> } {
  const values: Record<string, unknown> = {};
  const fieldErrors: Record<string, string> = {};
  for (const f of resource.fields) {
    if (f.createOnly && !isNew) continue; // never change keys that other records point to
    const raw = rawValue(f, formData);
    if (raw === "__invalid_json__") { fieldErrors[f.name] = `${f.label} isn't valid JSON. Check the brackets and quotes.`; continue; }
    if (raw === "__invalid_date__") { fieldErrors[f.name] = `${f.label} isn't a valid date and time.`; continue; }
    const result = schemaFor(f).safeParse(raw);
    if (result.success) values[f.name] = result.data;
    else {
      const msg = result.error.issues[0]?.message ?? `Check ${f.label.toLowerCase()}.`;
      fieldErrors[f.name] = f.json === "pathway_conditions" ? `${msg}. Use only the keys and value types listed below.` : msg;
    }
  }
  // Cross-field checks
  if (resource.table === "challenges" && values.opens_at && values.closes_at
      && new Date(values.closes_at as string) <= new Date(values.opens_at as string)) {
    fieldErrors.closes_at = "The closing time must be after the opening time.";
  }
  if (resource.table === "form_fields" && values.kind === "select" && !(Array.isArray(values.options) && values.options.length > 0)) {
    fieldErrors.options = "Add at least one choice for a “Choose from a list” question.";
  }
  if (resource.table === "pathway_rules") {
    const c = values.conditions as { funding_min?: number; funding_max?: number } | undefined;
    if (c && c.funding_min !== undefined && c.funding_max !== undefined && c.funding_min > c.funding_max) {
      fieldErrors.conditions = "funding_min can't be larger than funding_max.";
    }
  }
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, values };
}

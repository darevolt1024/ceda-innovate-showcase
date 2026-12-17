import { formatDate, TRACK_LABEL } from "@/lib/format";
import type { Field, Resource } from "./resources";
import type { FormValues } from "./resource-form";

/** ISO timestamp -> "YYYY-MM-DDTHH:mm" in Gaborone time, for datetime-local inputs. */
export function toGaboroneInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Gaborone", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour") === "24" ? "00" : get("hour")}:${get("minute")}`;
}

/** Database row -> values for the edit form. */
export function rowToFormValues(resource: Resource, row: Record<string, unknown> | null): FormValues {
  const out: FormValues = {};
  for (const f of resource.fields) {
    const v = row ? row[f.name] : undefined;
    if (f.kind === "checkbox") out[f.name] = row ? v === true : ["active", "published", "required"].includes(f.name);
    else if (f.kind === "json") out[f.name] = v === null || v === undefined ? (row ? "" : f.json === "pathway_conditions" ? "{}" : "") : JSON.stringify(v, null, 2);
    else if (f.kind === "datetime") out[f.name] = toGaboroneInput(v as string | null);
    else out[f.name] = v === null || v === undefined ? (!row && f.name === "position" ? "0" : "") : String(v);
  }
  return out;
}

/** One cell in a configuration list. */
export function displayValue(f: Field | undefined, v: unknown, departments: Map<string, string>): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (f?.name === "track_key") return TRACK_LABEL[String(v)] ?? String(v);
  if (f?.optionsFrom === "departments") return departments.get(String(v)) ?? "–";
  if (f?.kind === "select") return f.options?.find((o) => o.value === v)?.label ?? String(v);
  if (f?.kind === "datetime" || f?.name === "updated_at") return formatDate(String(v), true);
  return String(v);
}

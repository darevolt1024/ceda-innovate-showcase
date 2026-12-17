"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, type ActionState } from "./form-state";
import { adminOrNull, NOT_ADMIN } from "./guard";

/** Turn one AI feature on or off. The audit trigger records who did it. */
export async function toggleAiFlag(key: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const enabled = formData.get("value") === "true";
  const session = await adminOrNull();
  if (!session) return NOT_ADMIN;
  const supabase = await createClient();
  const { error, count } = await supabase.from("ai_feature_flags")
    .update({ enabled, updated_by: session.userId, updated_at: new Date().toISOString() }, { count: "exact" })
    .eq("key", key);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (!count) return { ok: false, message: "That AI feature doesn't exist." };
  revalidatePath("/staff/admin/ai");
  return { ok: true, message: `Turned ${enabled ? "on" : "off"}. It takes effect immediately and is recorded in the audit trail.` };
}

const SETTING_KEYS = ["require_staff_mfa", "chat_always_open"] as const;

/** Change a yes/no app setting. */
export async function setBooleanSetting(key: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const value = formData.get("value") === "true";
  if (!(await adminOrNull())) return NOT_ADMIN;
  if (!(SETTING_KEYS as readonly string[]).includes(key)) return { ok: false, message: "That setting can't be changed here." };
  const supabase = await createClient();
  const { error } = await supabase.from("app_settings").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/staff/admin/ai");
  return { ok: true, message: "Setting saved. It's recorded in the audit trail." };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Save opening hours for all seven weekdays at once. */
export async function saveBusinessHours(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const rows: { dow: number; opens: string | null; closes: string | null }[] = [];
  const fieldErrors: Record<string, string> = {};
  for (let dow = 0; dow < 7; dow++) {
    const closed = formData.get(`closed-${dow}`) === "on";
    const opens = String(formData.get(`opens-${dow}`) ?? "").slice(0, 5);
    const closes = String(formData.get(`closes-${dow}`) ?? "").slice(0, 5);
    if (closed) { rows.push({ dow, opens: null, closes: null }); continue; }
    const check = z.object({ opens: z.string().regex(TIME), closes: z.string().regex(TIME) }).safeParse({ opens, closes });
    if (!check.success) { fieldErrors[`d${dow}`] = "Enter an opening and closing time, or tick Closed."; continue; }
    if (closes <= opens) { fieldErrors[`d${dow}`] = "The closing time must be after the opening time."; continue; }
    rows.push({ dow, opens, closes });
  }
  if (Object.keys(fieldErrors).length) return { ok: false, message: "Some days need attention.", fieldErrors };
  const supabase = await createClient();
  const { error } = await supabase.from("business_hours").upsert(rows);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/staff/admin/hours");
  return { ok: true, message: "Chat hours saved. Live chat follows them straight away." };
}

const holidaySchema = z.object({
  day: z.iso.date("Choose a date."),
  name: z.string().trim().min(2, "Give the holiday a name.").max(100, "Keep the name under 100 characters."),
  confirmed: z.boolean(),
});

export async function addHoliday(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const parsed = holidaySchema.safeParse({ day: formData.get("day"), name: formData.get("name"), confirmed: formData.get("confirmed") === "on" });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { ok: false, message: "Check the holiday details.", fieldErrors };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("holidays").insert(parsed.data);
  if (error) return { ok: false, message: error.code === "23505" ? "There's already a holiday on that date." : friendlyDbError(error) };
  revalidatePath("/staff/admin/hours");
  return { ok: true, message: "Holiday added." };
}

export async function setHolidayConfirmed(day: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const confirmed = formData.get("value") === "true";
  if (!(await adminOrNull())) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.from("holidays").update({ confirmed }).eq("day", day);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/staff/admin/hours");
  return { ok: true, message: confirmed ? "Marked as confirmed." : "Marked as not confirmed." };
}

export async function removeHoliday(day: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.from("holidays").delete().eq("day", day);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/staff/admin/hours");
  return { ok: true, message: "Holiday removed." };
}

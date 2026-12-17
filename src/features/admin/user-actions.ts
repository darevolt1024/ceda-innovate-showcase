"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, type ActionState } from "./form-state";
import { adminOrNull, NOT_ADMIN } from "./guard";

const roleSchema = z.object({ role: z.string().min(1).max(40), op: z.enum(["grant", "revoke"]) });

/** Grant or remove one role. RLS stops an admin removing their own roles. */
export async function changeRole(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await adminOrNull();
  if (!session) return NOT_ADMIN;
  const parsed = roleSchema.safeParse({ role: formData.get("role"), op: formData.get("op") });
  if (!parsed.success) return { ok: false, message: "Choose a role to change." };
  const { role, op } = parsed.data;
  const supabase = await createClient();

  if (op === "grant") {
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role_key: role, granted_by: session.userId });
    if (error) return { ok: false, message: error.code === "23505" ? "They already have that role." : friendlyDbError(error) };
  } else {
    if (userId === session.userId) return { ok: false, message: "You can't remove your own roles. Ask another admin." };
    const { error, count } = await supabase.from("user_roles").delete({ count: "exact" }).eq("user_id", userId).eq("role_key", role);
    if (error) return { ok: false, message: friendlyDbError(error) };
    if (!count) return { ok: false, message: "They didn't have that role." };
  }
  revalidatePath(`/staff/admin/users/${userId}`);
  return { ok: true, message: op === "grant" ? "Role granted. It's recorded in the audit trail." : "Role removed. It's recorded in the audit trail." };
}

const staffSchema = z.object({
  is_staff: z.boolean(),
  verified: z.boolean(),
  department_id: z.union([z.literal(""), z.uuid()]),
  branch_id: z.union([z.literal(""), z.uuid()]),
});

/** Mark someone as verified CEDA staff (needed to submit on the staff track) and set their department or branch. */
export async function saveStaffDetails(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const parsed = staffSchema.safeParse({
    is_staff: formData.get("is_staff") === "on",
    verified: formData.get("verified") === "on",
    department_id: formData.get("department_id") ?? "",
    branch_id: formData.get("branch_id") ?? "",
  });
  if (!parsed.success) return { ok: false, message: "Check the department and branch, then try again." };
  const v = parsed.data;
  if (v.verified && !v.is_staff) return { ok: false, message: "Only staff accounts can be verified. Tick “CEDA staff member” too." };

  const supabase = await createClient();
  const { data: current } = await supabase.from("profiles").select("staff_verified_at").eq("id", userId).maybeSingle();
  if (!current) return { ok: false, message: "We couldn't find that person." };
  const { error } = await supabase.from("profiles").update({
    is_staff: v.is_staff,
    // Keep the original verification time if they were already verified.
    staff_verified_at: v.verified ? current.staff_verified_at ?? new Date().toISOString() : null,
    department_id: v.department_id || null,
    branch_id: v.branch_id || null,
  }).eq("id", userId);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath(`/staff/admin/users/${userId}`);
  return { ok: true, message: "Staff details saved." };
}

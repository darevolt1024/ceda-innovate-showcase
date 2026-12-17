"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, type ActionState } from "./form-state";
import { adminOrNull, NOT_ADMIN } from "./guard";
import { sendEmailsSoon } from "@/lib/email/outbox";

const moveSchema = z.object({
  to: z.string().min(1, "Choose where to move the idea."),
  note: z.string().trim().min(3, "Add a short note saying why. It's kept in the stage history.").max(2000, "Keep the note under 2,000 characters."),
});

/** Move an idea through transition_idea(). The database checks the move is allowed. */
export async function moveIdea(ideaId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const parsed = moveSchema.safeParse({ to: formData.get("to"), note: formData.get("note") ?? "" });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { ok: false, message: "Add a note before moving the idea.", fieldErrors };
  }
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("transition_idea", { p_idea: ideaId, p_to: parsed.data.to, p_note: parsed.data.note });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath(`/staff/ideas/${ideaId}`);
  revalidatePath("/staff/pipeline");
  return { ok: true, message: "Moved. The innovator has been notified and the move is in the stage history." };
}

/** Assign an evaluator through assign_evaluator(). It refuses the owner and the assisting officer. */
export async function assignEvaluator(ideaId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const parsed = z.uuid().safeParse(formData.get("evaluator"));
  if (!parsed.success) return { ok: false, message: "Choose an evaluator.", fieldErrors: { evaluator: "Choose an evaluator." } };
  const supabase = await createClient();
  sendEmailsSoon(); // runs after the response, once this action has queued its email
  const { error } = await supabase.rpc("assign_evaluator", { p_idea: ideaId, p_evaluator: parsed.data });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath(`/staff/ideas/${ideaId}`);
  return { ok: true, message: "Evaluator assigned. They've been notified and must declare any conflict before scoring." };
}

/** Tag the owning department of a staff idea, so its process owner can follow it. */
export async function setDepartment(ideaId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const raw = formData.get("department");
  const parsed = z.union([z.literal(""), z.uuid()]).safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Choose a department from the list." };
  const supabase = await createClient();
  const { error } = await supabase.from("ideas").update({ department_id: parsed.data || null }).eq("id", ideaId);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath(`/staff/ideas/${ideaId}`);
  return { ok: true, message: "Department saved." };
}

"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Close a deletion request. Admins only (also enforced by RLS "admin close"); the audit trigger records who and when. */
export async function closePrivacyRequest(formData: FormData) {
  await requireRole(["admin"], "/staff/admin/requests");
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status") === "rejected" ? "rejected" : "done";
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  if (!note) throw new Error("Write what was done, or why the data is kept.");
  const supabase = await createClient();
  // Keep the citizen's own note; add CEDA's answer after it.
  const { data: req } = await supabase.from("dsr_requests").select("note").eq("id", id).maybeSingle();
  const combined = req?.note ? `${req.note}\nCEDA: ${note}` : `CEDA: ${note}`;
  const { error } = await supabase.from("dsr_requests")
    .update({ status, note: combined, closed_at: new Date().toISOString() })
    .eq("id", id).eq("status", "open");
  if (error) throw new Error("Could not close the request. Try again.");
  revalidatePath("/staff/admin/requests");
}

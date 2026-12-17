"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { findResource, parseResourceForm } from "./resources";
import { friendlyDbError, type ActionState } from "./form-state";
import { adminOrNull, NOT_ADMIN } from "./guard";
import { untyped } from "./untyped";

/** Create (id = null) or update one configuration record. Triggers write the audit log. */
export async function saveResource(resourceKey: string, id: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await adminOrNull();
  if (!session) return NOT_ADMIN;
  const resource = findResource(resourceKey);
  if (!resource) return { ok: false, message: "That configuration area doesn't exist." };

  const isNew = id === null;
  const parsed = parseResourceForm(resource, formData, isNew);
  if (!parsed.ok) return { ok: false, message: "Some fields need attention.", fieldErrors: parsed.fieldErrors };

  const values = parsed.values;
  if (resource.table === "cms_pages") {
    values.updated_at = new Date().toISOString();
    values.updated_by = session.userId;
  }

  const db = untyped(await createClient());
  const result = isNew
    ? await db.from(resource.table).insert(values).select(resource.pk).single()
    : await db.from(resource.table).update(values).eq(resource.pk, id).select(resource.pk).single();

  if (result.error) return { ok: false, message: friendlyDbError(result.error) };

  revalidatePath(`/staff/admin/${resource.key}`);
  if (isNew) {
    const newId = (result.data as unknown as Record<string, string>)[resource.pk];
    redirect(`/staff/admin/${resource.key}/${encodeURIComponent(newId)}?saved=1`);
  }
  return { ok: true, message: "Saved. The change is recorded in the audit trail." };
}

/** Delete one configuration record. Fails with a clear message if other records still use it. */
export async function deleteResource(resourceKey: string, id: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  if (!(await adminOrNull())) return NOT_ADMIN;
  const resource = findResource(resourceKey);
  if (!resource) return { ok: false, message: "That configuration area doesn't exist." };

  const db = untyped(await createClient());
  const { error, count } = await db.from(resource.table).delete({ count: "exact" }).eq(resource.pk, id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (count === 0) return { ok: false, message: "Nothing was deleted. It may already be gone." };

  revalidatePath(`/staff/admin/${resource.key}`);
  redirect(`/staff/admin/${resource.key}?deleted=1`);
}

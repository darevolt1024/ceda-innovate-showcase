import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Download a checked file. The user's own client decides access (RLS on attachments:
 * people who can see the idea, and only clean files unless they uploaded it). Then the
 * admin client makes a signed link that works for 60 seconds.
 */
export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: att } = await supabase
    .from("attachments")
    .select("id, storage_path, filename, scan_status")
    .eq("id", id)
    .maybeSingle();
  if (!att || att.scan_status !== "clean") return new Response("Not found", { status: 404 });

  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("attachments")
    .createSignedUrl(att.storage_path, 60, { download: att.filename });
  if (error || !data) return new Response("We couldn't open this file. Try again.", { status: 500 });

  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { "Cache-Control": "no-store" } });
}

/**
 * Remove an attachment from a draft. The user's client deletes the row (RLS allows only the
 * uploader, and only while the idea is a draft or in feedback). If that worked, the admin client
 * removes the stored file, which users cannot delete directly.
 */
export async function DELETE(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "File not found." }, { status: 404 });

  const supabase = await createClient();
  const { data: deleted } = await supabase
    .from("attachments")
    .delete()
    .eq("id", id)
    .select("storage_path, uploaded_by, idea_id");
  if (!deleted || deleted.length === 0) {
    return Response.json({ error: "You can only remove your own files while the idea is being edited." }, { status: 403 });
  }

  // The path was typed by the browser: only remove files inside the uploader's own folder for this idea.
  const row = deleted[0];
  const path = row.storage_path;
  if (!path.startsWith(`${row.uploaded_by}/${row.idea_id}/`) || path.includes("..")) return Response.json({ ok: true });

  const admin = createAdminClient();
  await Promise.all([admin.storage.from("attachments").remove([path]), admin.storage.from("quarantine").remove([path])]);
  return Response.json({ ok: true });
}

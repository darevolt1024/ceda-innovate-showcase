import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkFile } from "@/features/wizard/file-check";

export const runtime = "nodejs";

const Body = z.object({ attachmentId: z.uuid() });

/**
 * Checks a file the browser has just put in the private 'quarantine' bucket.
 * 1. The USER client proves the attachment row is theirs (RLS).
 * 2. Only then does the admin client read the file, check it, and move clean files to 'attachments'.
 */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Missing attachment." }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in again to upload files." }, { status: 401 });

  // Step 1: access check as the user. RLS only returns rows they may see.
  const { data: att } = await supabase
    .from("attachments")
    .select("id, idea_id, uploaded_by, storage_path, scan_status")
    .eq("id", parsed.data.attachmentId)
    .maybeSingle();
  if (!att || att.uploaded_by !== user.id) return Response.json({ error: "File not found." }, { status: 404 });
  if (att.scan_status !== "pending") return Response.json({ status: att.scan_status });

  // The row's path is typed by the browser, so make sure it points inside the user's own folder
  // for this idea. Otherwise someone could ask us to move another person's upload.
  const ownPrefix = `${user.id}/${att.idea_id}/`;
  const fileName = att.storage_path.slice(ownPrefix.length);
  if (!att.storage_path.startsWith(ownPrefix) || !/^[A-Za-z0-9._-]+$/.test(fileName) || fileName.includes("..")) {
    return Response.json({ error: "File not found." }, { status: 404 });
  }

  // Step 2: system work with the service role, only on the row proven above.
  const admin = createAdminClient();
  const reject = async (reason: string) => {
    await admin.from("attachments").update({ scan_status: "rejected", scan_reason: reason }).eq("id", att.id);
    await admin.storage.from("quarantine").remove([att.storage_path]);
    return Response.json({ status: "rejected", reason });
  };

  const { data: blob, error: dlError } = await admin.storage.from("quarantine").download(att.storage_path);
  if (dlError || !blob) return reject("We couldn't find the uploaded file. Upload it again.");

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const result = checkFile(bytes);
  if (!result.ok) return reject(result.reason);

  const { error: upError } = await admin.storage
    .from("attachments")
    .upload(att.storage_path, bytes, { contentType: result.mime, upsert: false });
  if (upError) {
    return Response.json({ error: "We couldn't finish checking this file. Try again in a minute." }, { status: 500 });
  }

  await admin
    .from("attachments")
    .update({
      scan_status: "clean",
      scan_reason: null,
      sha256: result.sha256,
      mime: result.mime,
      size_bytes: bytes.byteLength,
      storage_path: att.storage_path, // same path, now in the 'attachments' bucket
    })
    .eq("id", att.id);
  await admin.storage.from("quarantine").remove([att.storage_path]);

  return Response.json({ status: "clean" });
}

"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Attachment, RequiredDoc } from "./types";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Keep only safe characters so the storage path is predictable. */
function safeName(name: string) {
  const cleaned = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/\.{2,}/g, ".").replace(/^[-.]+/, "");
  return cleaned.slice(-80) || "file";
}

function StatusChip({ a }: { a: Attachment }) {
  if (a.scan_status === "clean") return <span className="chip chip-pos">Ready</span>;
  if (a.scan_status === "rejected") return <span className="chip chip-neg">Rejected</span>;
  return <span className="chip chip-info">Checking</span>;
}

/**
 * Document upload for step 6. The browser puts the file in the private 'quarantine' bucket,
 * records it, then asks /api/uploads/scan to check it. Only checked files can be opened.
 */
export function Uploads(props: {
  ideaId: string;
  userId: string;
  docs: RequiredDoc[];
  attachments: Attachment[];
  setAttachments: (update: (prev: Attachment[]) => Attachment[]) => void;
  errors: Record<string, string>;
}) {
  const { ideaId, userId, docs, attachments, setAttachments, errors } = props;
  const [localError, setLocalError] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  // Files not linked to a listed document type are shown under the first one.
  const groups = docs.length > 0 ? docs : [{ id: "", label: "Supporting documents", help: null, required: false }];

  async function upload(docId: string, file: File) {
    setLocalError((e) => ({ ...e, [docId]: "" }));
    if (file.size > MAX_BYTES) return setLocalError((e) => ({ ...e, [docId]: `${file.name} is larger than 10 MB. Make it smaller and try again.` }));
    if (!/\.(pdf|png|jpe?g)$/i.test(file.name)) {
      return setLocalError((e) => ({ ...e, [docId]: `${file.name} is not a PDF, JPG or PNG file.` }));
    }

    setBusy(docId);
    const supabase = createClient();
    const path = `${userId}/${ideaId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const { error: upErr } = await supabase.storage.from("quarantine").upload(path, file, { contentType: file.type || "application/octet-stream" });
    if (upErr) {
      setBusy(null);
      return setLocalError((e) => ({ ...e, [docId]: "The upload didn't finish. Check your connection and try again." }));
    }

    const { data: row, error: rowErr } = await supabase
      .from("attachments")
      .insert({
        idea_id: ideaId,
        uploaded_by: userId,
        required_document_id: docId || null,
        filename: file.name.slice(0, 200),
        mime: file.type || "application/octet-stream",
        size_bytes: file.size,
        storage_path: path,
      })
      .select("id, filename, size_bytes, scan_status, scan_reason, required_document_id")
      .single();
    setBusy(null);
    if (rowErr || !row) {
      return setLocalError((e) => ({ ...e, [docId]: "We couldn't add this file to your idea. Try again." }));
    }
    const added = row as Attachment;
    setAttachments((prev) => [...prev, added]);

    // Ask the server to check it. Until it answers, the file shows "Checking".
    try {
      const res = await fetch("/api/uploads/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attachmentId: added.id }),
      });
      const out = (await res.json()) as { status?: Attachment["scan_status"]; reason?: string; error?: string };
      if (out.status) {
        setAttachments((prev) => prev.map((a) => (a.id === added.id ? { ...a, scan_status: out.status!, scan_reason: out.reason ?? null } : a)));
      } else {
        setLocalError((e) => ({ ...e, [docId]: out.error ?? "We couldn't check this file. Remove it and upload it again." }));
      }
    } catch {
      setLocalError((e) => ({ ...e, [docId]: "We couldn't check this file. Remove it and upload it again." }));
    }
  }

  async function remove(a: Attachment) {
    const res = await fetch(`/api/uploads/${a.id}`, { method: "DELETE" });
    if (res.ok) setAttachments((prev) => prev.filter((x) => x.id !== a.id));
    else setLocalError((e) => ({ ...e, [a.required_document_id ?? ""]: `We couldn't remove ${a.filename}. Try again.` }));
  }

  return (
    <div className="grid gap-6">
      {groups.map((doc, i) => {
        const files = attachments.filter((a) => (a.required_document_id ?? "") === doc.id || (i === 0 && !groups.some((g) => g.id === (a.required_document_id ?? ""))));
        const inputId = `upload-${doc.id || "any"}`;
        const error = localError[doc.id] || errors[`doc.${doc.id}`];
        return (
          <section key={doc.id || "any"} aria-labelledby={`${inputId}-label`}>
            <h3 id={`${inputId}-label`} className="field-label">
              {doc.label}
              <span className="ml-2 text-[0.8rem] font-normal text-muted">{doc.required ? "Required" : "Optional"}</span>
            </h3>
            <p className="field-help mt-0 mb-2">{doc.help ?? "PDF, JPG or PNG, up to 10 MB."} Every file is checked before anyone can open it.</p>

            <ul className="grid gap-2" aria-live="polite">
              {files.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[6px] border border-border px-3 py-2">
                  <span className="min-w-0 flex-1 truncate">
                    {a.scan_status === "clean" ? (
                      <a href={`/api/uploads/${a.id}`} className="underline underline-offset-2">{a.filename}</a>
                    ) : a.filename}
                  </span>
                  <span className="text-sm text-muted">{formatSize(a.size_bytes)}</span>
                  <StatusChip a={a} />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(a)}>
                    Remove<span className="sr-only"> {a.filename}</span>
                  </button>
                  {a.scan_status === "rejected" && a.scan_reason && (
                    <p className="w-full text-sm text-negative">{a.scan_reason}</p>
                  )}
                </li>
              ))}
            </ul>

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="btn btn-secondary btn-sm has-focus-visible:outline-2 has-focus-visible:outline-primary">
                <input
                  id={inputId}
                  type="file"
                  accept={ACCEPT}
                  className="sr-only"
                  disabled={busy !== null}
                  aria-describedby={`${inputId}-error`}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) upload(doc.id, file);
                  }}
                />
                {busy === doc.id ? "Uploading..." : files.length > 0 ? "Add another file" : "Choose a file"}
              </label>
            </div>
            <p id={`${inputId}-error`} className="field-error" aria-live="polite">{error ?? ""}</p>
          </section>
        );
      })}
    </div>
  );
}

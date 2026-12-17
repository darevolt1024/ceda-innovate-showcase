import "server-only";
import { createHash } from "node:crypto";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB, same limit as the storage buckets

export type FileCheck =
  | { ok: true; mime: "application/pdf" | "image/png" | "image/jpeg"; sha256: string }
  | { ok: false; reason: string };

/** Which file type the first bytes say this is. We never trust the file name or the browser's type. */
function detectType(bytes: Uint8Array): "application/pdf" | "image/png" | "image/jpeg" | null {
  const starts = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // "%PDF-"
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  return null;
}

/**
 * PDF features that can run code or carry hidden files. PDF names can be written with
 * #xx hex escapes (for example /J#61vaScript), so we decode those before searching.
 * Limitation: content inside compressed object streams is not inspected.
 */
const RISKY_PDF_NAMES = /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction)(?![A-Za-z])/;

function pdfHasRiskyContent(bytes: Uint8Array): boolean {
  const text = Buffer.from(bytes).toString("latin1");
  const decoded = text.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  return RISKY_PDF_NAMES.test(decoded);
}

/** Checks one uploaded file. Reasons are written for the person who uploaded it. */
export function checkFile(bytes: Uint8Array): FileCheck {
  if (bytes.byteLength === 0) return { ok: false, reason: "The file is empty. Choose the file again." };
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return { ok: false, reason: "The file is larger than 10 MB. Make it smaller and upload it again." };

  const mime = detectType(bytes);
  if (!mime) return { ok: false, reason: "Only PDF, JPG and PNG files are accepted." };

  if (mime === "application/pdf" && pdfHasRiskyContent(bytes)) {
    return {
      ok: false,
      reason: "This PDF contains scripts, actions or embedded files, which we can't accept. Save it again as a plain PDF (for example with Print to PDF) and upload it.",
    };
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return { ok: true, mime, sha256 };
}

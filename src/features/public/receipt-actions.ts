"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ReceiptResult = {
  found: boolean;
  receipt?: string;
  idea_ref?: string;
  version?: number;
  issued_at?: string;
  sha256?: string;
  hash_matches?: boolean;
  content_matches?: boolean | null;
  supplied_hash_matches?: boolean | null;
};

export type ReceiptState =
  | { kind: "idle" }
  | { kind: "error"; field?: "receipt" | "sha256"; message: string; receipt: string; sha256: string }
  | { kind: "result"; result: ReceiptResult; receipt: string; sha256: string };

const schema = z.object({
  receipt: z.string().trim().min(1, "Enter the receipt ID, for example RCPT-2026-000103.")
    .max(40, "That is too long to be a receipt ID. Check it and try again.")
    .regex(/^rcpt-\d{4}-\d{1,10}$/i, "Receipt IDs look like RCPT-2026-000103. Check it and try again."),
  sha256: z.string().trim()
    .refine((v) => v === "" || /^[0-9a-f]{64}$/i.test(v), "A SHA-256 fingerprint is 64 characters, using 0-9 and a-f. Check it, or leave it empty."),
});

/** Checks a receipt with the verify_receipt rpc (anyone may call it; it reveals only reference, version and time). */
export async function checkReceipt(_prev: ReceiptState, formData: FormData): Promise<ReceiptState> {
  const receipt = String(formData.get("receipt") ?? "");
  const sha256 = String(formData.get("sha256") ?? "");
  const parsed = schema.safeParse({ receipt, sha256 });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { kind: "error", field: issue.path[0] as "receipt" | "sha256", message: issue.message, receipt, sha256 };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("verify_receipt", {
    p_receipt: parsed.data.receipt,
    ...(parsed.data.sha256 ? { p_sha256: parsed.data.sha256 } : {}),
  });
  if (error) {
    return { kind: "error", message: "We couldn't check the receipt just now. Try again in a minute.", receipt, sha256 };
  }
  return { kind: "result", result: data as unknown as ReceiptResult, receipt, sha256 };
}

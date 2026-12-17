"use client";

import { useActionState } from "react";
import { formatDate } from "@/lib/format";
import { checkReceipt, type ReceiptState } from "./receipt-actions";

export function ReceiptForm() {
  const [state, action, pending] = useActionState<ReceiptState, FormData>(checkReceipt, { kind: "idle" });
  const err = state.kind === "error" ? state : null;
  const receiptValue = state.kind === "idle" ? "" : state.receipt;
  const shaValue = state.kind === "idle" ? "" : state.sha256;

  return (
    <div className="space-y-6">
      <form action={action} className="card space-y-5 p-5" noValidate>
        <div>
          <label htmlFor="receipt" className="field-label">Receipt ID</label>
          <input
            id="receipt" name="receipt" className="input mono" autoComplete="off" spellCheck={false}
            placeholder="RCPT-2026-000103" defaultValue={receiptValue} key={`r-${receiptValue}`}
            aria-invalid={err?.field === "receipt" || undefined}
            aria-describedby={err?.field === "receipt" ? "receipt-err" : "receipt-help"}
          />
          <p id="receipt-help" className="field-help">It is on the receipt you got by email and on your idea&apos;s page.</p>
          {err?.field === "receipt" && <p id="receipt-err" className="field-error">{err.message}</p>}
        </div>
        <div>
          <label htmlFor="sha256" className="field-label">SHA-256 fingerprint (optional)</label>
          <input
            id="sha256" name="sha256" className="input mono text-sm" autoComplete="off" spellCheck={false}
            defaultValue={shaValue} key={`s-${shaValue}`}
            aria-invalid={err?.field === "sha256" || undefined}
            aria-describedby={err?.field === "sha256" ? "sha-err" : "sha-help"}
          />
          <p id="sha-help" className="field-help">Paste the 64-character fingerprint from the receipt to check it matches too.</p>
          {err?.field === "sha256" && <p id="sha-err" className="field-error">{err.message}</p>}
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Checking..." : "Check receipt"}</button>
      </form>

      <div aria-live="polite">
        {err && !err.field && <p className="notice notice-neg">{err.message}</p>}
        {state.kind === "result" && <ResultPanel state={state} />}
      </div>
    </div>
  );
}

function ResultPanel({ state }: { state: Extract<ReceiptState, { kind: "result" }> }) {
  const r = state.result;
  if (!r.found) {
    return (
      <div className="notice notice-neg">
        <p className="font-semibold">We have no receipt with that ID.</p>
        <p className="mt-1">Check each character and try again. If you copied it from an email, make sure nothing was left out.</p>
      </div>
    );
  }
  // content_matches is null when the idea was later deleted (only the receipt hash is kept).
  const genuine = r.hash_matches === true && r.content_matches !== false && r.supplied_hash_matches !== false;
  return (
    <div className="card p-5">
      <p className={genuine ? "notice notice-pos" : "notice notice-neg"}>
        <span className="font-semibold">{genuine ? "This receipt is genuine." : "This receipt does not check out."}</span>{" "}
        {genuine
          ? "It was issued by CEDA Innovate and the recorded submission has not changed since."
          : "Something below does not match. Contact support with the receipt ID."}
      </p>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        <Row label="Receipt"><span className="mono">{r.receipt}</span></Row>
        <Row label="Idea reference"><span className="mono">{r.idea_ref}</span></Row>
        <Row label="Version">{r.version}</Row>
        <Row label="Issued">{r.issued_at ? `${formatDate(r.issued_at, true)} Gaborone time` : ""}</Row>
        <Row label="Fingerprint recomputed">{r.hash_matches ? <Yes>Matches</Yes> : <No>Does not match</No>}</Row>
        <Row label="Stored submission">{r.content_matches === null || r.content_matches === undefined ? <span className="text-muted">No longer stored</span> : r.content_matches ? <Yes>Unchanged</Yes> : <No>Differs from the receipt</No>}</Row>
        <Row label="Fingerprint you entered">
          {r.supplied_hash_matches === null || r.supplied_hash_matches === undefined
            ? <span className="text-muted">Not checked</span>
            : r.supplied_hash_matches ? <Yes>Matches</Yes> : <No>Does not match</No>}
        </Row>
      </dl>
      {r.sha256 && (
        <div className="mt-5">
          <p className="text-sm text-muted">Recorded SHA-256</p>
          <p className="mono mt-1 break-all text-sm">{r.sha256}</p>
        </div>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}
const Yes = ({ children }: { children: React.ReactNode }) => <span className="chip chip-pos">{children}</span>;
const No = ({ children }: { children: React.ReactNode }) => <span className="chip chip-neg">{children}</span>;

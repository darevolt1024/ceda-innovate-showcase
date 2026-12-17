import { formatDate, STAGE_LABEL } from "@/lib/format";

type Row = { idea_id: string; ref: string; title: string; stage_key: string; similarity: number; first_receipt_at: string | null; this_receipt_at: string | null };

/**
 * Similar ideas for evaluators, committee and admins (spec section 6).
 * Receipt timestamps settle who was first. The submitter never sees this list.
 */
export function SimilarIdeas({ rows }: { rows: Row[] }) {
  return (
    <section className="mt-6 rounded-[8px] border border-border p-4" aria-labelledby="similar-h">
      <h3 id="similar-h" className="text-base">Similar ideas</h3>
      <p className="mt-1 text-xs text-muted">Visible to evaluators, the committee and admins only. Found inside our own database; no text left the platform.</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm">No similar ideas found.</p>
      ) : (
        <ul className="mt-2 grid gap-3 text-sm">
          {rows.map((r) => {
            const otherFirst = r.first_receipt_at && r.this_receipt_at ? new Date(r.first_receipt_at) < new Date(r.this_receipt_at) : null;
            return (
              <li key={r.idea_id} className="border-t border-rule pt-2 first:border-t-0 first:pt-0">
                <div className="font-semibold">{r.title}</div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-muted">
                  <span className="mono">{r.ref}</span>
                  <span>{Math.round(r.similarity * 100)}% similar</span>
                  <span>{STAGE_LABEL[r.stage_key] ?? r.stage_key}</span>
                </div>
                <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
                  <dt className="text-muted">That idea received</dt>
                  <dd>
                    {r.first_receipt_at ? formatDate(r.first_receipt_at, true) : "No receipt"}
                    {otherFirst === true && <span className="chip chip-warn ml-2">Received first</span>}
                  </dd>
                  <dt className="text-muted">This idea received</dt>
                  <dd>
                    {r.this_receipt_at ? formatDate(r.this_receipt_at, true) : "No receipt"}
                    {otherFirst === false && <span className="chip chip-info ml-2">Received first</span>}
                  </dd>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

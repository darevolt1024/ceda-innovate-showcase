import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { closePrivacyRequest } from "@/features/admin/privacy-request-actions";

export const metadata: Metadata = { title: "Privacy requests" };

const DAY_MS = 86_400_000;
const daysLeftOf = (createdAt: string) => 30 - Math.floor((Date.now() - new Date(createdAt).getTime()) / DAY_MS);

/** Account deletion requests from citizens. The account page promises an answer within 30 days. */
export default async function PrivacyRequestsPage() {
  await requireRole(["admin"], "/staff/admin/requests");
  const supabase = await createClient();
  const { data: requests } = await supabase.from("dsr_requests")
    .select("id, user_id, kind, status, note, created_at, closed_at")
    .eq("kind", "deletion").order("status").order("created_at").limit(200);
  const ids = [...new Set((requests ?? []).map((r) => r.user_id))];
  const { data: people } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", ids)
    : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const open = (requests ?? []).filter((r) => r.status === "open");
  const closed = (requests ?? []).filter((r) => r.status !== "open");

  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/admin" />
      <PageTitle
        title="Privacy requests"
        intro="People who asked CEDA to delete their account. Under the Data Protection Act they must get an answer within 30 days. Delete or anonymise their data, or record why CEDA must keep it (for example an open loan or a legal hold), then close the request here. Every close is recorded in the audit trail."
      />

      <h2 className="text-xl">Open ({open.length})</h2>
      {open.length === 0 ? (
        <p className="mt-2 text-muted">No open requests.</p>
      ) : (
        <ul className="mt-3 grid gap-4">
          {open.map((r) => {
            const p = who.get(r.user_id);
            const daysLeft = daysLeftOf(r.created_at);
            return (
              <li key={r.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{p?.full_name || "Unknown person"}</p>
                    <p className="text-sm text-muted">{p?.email ?? r.user_id}</p>
                    <p className="mt-1 text-sm">Asked {formatDate(r.created_at)}{r.note ? `: "${r.note}"` : ""}</p>
                  </div>
                  <span className={`chip ${daysLeft < 0 ? "chip-neg" : daysLeft <= 7 ? "chip-warn" : ""}`}>
                    {daysLeft < 0 ? `${-daysLeft} days overdue` : `${daysLeft} days left`}
                  </span>
                </div>
                <form action={closePrivacyRequest} className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end">
                  <input type="hidden" name="id" value={r.id} />
                  <div>
                    <label htmlFor={`s-${r.id}`} className="field-label">Outcome</label>
                    <select id={`s-${r.id}`} name="status" className="input" defaultValue="done">
                      <option value="done">Deleted or anonymised</option>
                      <option value="rejected">Kept, with a lawful reason</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`n-${r.id}`} className="field-label">What was done, or why it is kept</label>
                    <input id={`n-${r.id}`} name="note" required maxLength={1000} className="input" />
                  </div>
                  <button type="submit" className="btn btn-primary">Close request</button>
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mt-10 text-xl">Closed ({closed.length})</h2>
      {closed.length === 0 ? (
        <p className="mt-2 text-muted">None yet.</p>
      ) : (
        <div className="card mt-3 overflow-x-auto">
          <table className="table min-w-[36rem]">
            <thead><tr><th scope="col">Person</th><th scope="col">Asked</th><th scope="col">Closed</th><th scope="col">Outcome</th><th scope="col">Note</th></tr></thead>
            <tbody>
              {closed.map((r) => (
                <tr key={r.id}>
                  <td>{who.get(r.user_id)?.full_name || r.user_id}</td>
                  <td>{formatDate(r.created_at)}</td>
                  <td>{formatDate(r.closed_at)}</td>
                  <td>{r.status === "done" ? "Deleted or anonymised" : "Kept"}</td>
                  <td>{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

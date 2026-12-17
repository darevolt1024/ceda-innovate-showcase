import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";

export const metadata: Metadata = { title: "Branch desk" };

/** Ideas this officer submitted for walk-in citizens: status only, never scores. */
export default async function BranchDeskPage() {
  const session = await requireRole(["branch_officer"], "/branch");
  const supabase = await createClient();

  const { data: ideas } = await supabase
    .from("ideas")
    .select("id, ref, title, stage_key, created_at, submitted_at")
    .eq("is_assisted", true)
    .eq("submitted_by", session.userId)
    .order("created_at", { ascending: false });
  const ids = (ideas ?? []).map((i) => i.id);
  const { data: consents } = ids.length
    ? await supabase.from("assisted_consents").select("idea_id, citizen_name, otp_verified_at, claimed_at, withdrawn_at").in("idea_id", ids)
    : { data: [] };
  const consentOf = new Map((consents ?? []).map((c) => [c.idea_id, c]));

  return (
    <>
      <StaffNav current="/branch" />
      <div className="container-page py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl">Branch desk</h1>
            <p className="mt-1 max-w-2xl text-muted">
              Submit an idea for a citizen who is with you at the counter. They confirm consent with a code we email them, and the idea belongs to them.
            </p>
          </div>
          <Link href="/branch/new" className="btn btn-primary">Submit for a citizen</Link>
        </div>

        <section aria-labelledby="h-assisted" className="card overflow-x-auto">
          <h2 id="h-assisted" className="px-5 pt-5 text-lg">Ideas you helped submit</h2>
          {ids.length === 0 ? (
            <p className="p-5 text-muted">You haven&apos;t submitted an idea for a citizen yet.</p>
          ) : (
            <table className="table mt-3">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Citizen</th>
                  <th scope="col">Idea</th>
                  <th scope="col">Status</th>
                  <th scope="col">Claimed by the citizen</th>
                </tr>
              </thead>
              <tbody>
                {(ideas ?? []).map((i) => {
                  const c = consentOf.get(i.id);
                  return (
                    <tr key={i.id}>
                      <td><Link href={`/branch/${i.id}`} className="mono">{i.ref}</Link></td>
                      <td>{c?.citizen_name ?? <span className="text-muted">Not entered</span>}</td>
                      <td>{i.title || <span className="text-muted">Untitled draft</span>}</td>
                      <td>
                        {c?.withdrawn_at ? <span className="chip chip-neg">Consent withdrawn</span> : <StageChip stage={i.stage_key} />}
                        <span className="block text-[0.8rem] text-muted">
                          {i.submitted_at ? `Submitted ${formatDate(i.submitted_at)}` : c?.otp_verified_at ? "Consent confirmed" : "Waiting for consent code"}
                        </span>
                      </td>
                      <td>
                        {c?.claimed_at ? <span className="chip chip-pos">Claimed {formatDate(c.claimed_at)}</span> : <span className="chip">Not yet</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

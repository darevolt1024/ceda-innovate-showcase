import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/features/admin/admin-nav";

export const metadata: Metadata = { title: "Reach by district" };

/** Committee members and reviewers only (also enforced in ceda.district_report). Totals, never names. */
export default async function ReachPage() {
  await requireRole(["committee", "evaluator"], "/staff/reach");
  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc("district_report");
  const n = (v: number | null) => (v === null ? <span className="text-muted">Fewer than 5</span> : v);

  return (
    <div className="container-page py-8">
      <PageTitle
        title="Reach by district"
        intro="Citizen innovators and the ideas they submitted, by the district they gave at sign-up. Accounts made before the district was asked for are under Not given."
      />
      {error ? (
        <p className="notice notice-neg">We couldn&apos;t load the district totals. Try again, or report it through support.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table min-w-[24rem]">
            <caption className="sr-only">Citizen innovators and submitted ideas per district</caption>
            <thead>
              <tr><th scope="col">District</th><th scope="col" className="!text-right">Innovators</th><th scope="col" className="!text-right">Ideas submitted</th></tr>
            </thead>
            <tbody>
              {(rows ?? []).length === 0 && <tr><td colSpan={3} className="text-muted">No citizen innovators yet.</td></tr>}
              {(rows ?? []).map((r) => (
                <tr key={r.district}>
                  <td className="font-semibold">{r.district}</td>
                  <td className="text-right tabular-nums">{n(r.innovators)}</td>
                  <td className="text-right tabular-nums">{n(r.ideas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-sm text-muted">
        Counts under 5 are hidden so that nobody in a small district can be identified. Only committee members and reviewers can open this page.
      </p>
    </div>
  );
}

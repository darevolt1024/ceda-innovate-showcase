import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TRACK_LABEL } from "@/lib/format";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { buildReports, isSampleData } from "@/features/admin/reports";
import { ReportTableView } from "@/features/admin/report-table";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const session = await requireRole(["admin", "committee"], "/staff/reports");
  const isAdmin = session.roles.includes("admin");
  const supabase = await createClient();
  const [reports, sample] = await Promise.all([buildReports(supabase, { isAdmin }), isSampleData(supabase)]);
  const exportHref = (key: string) => `/api/admin/export/${key}`;

  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/reports" showAdmin={isAdmin} />
      <PageTitle title="Reports" intro="Participation, decisions, timelines, challenges and impact, split by track. Each table can be exported as CSV with totals only and no personal details." />

      {sample && (
        <p className="notice mb-6" role="note">
          These figures include sample records. They are not real CEDA figures.
        </p>
      )}

      <section aria-labelledby="h-innovators" className="mb-6 grid gap-3 sm:grid-cols-2">
        <h2 id="h-innovators" className="sr-only">Registered innovators</h2>
        {(["staff", "citizen"] as const).map((t) => (
          <div key={t} className="card p-4">
            <p className="text-sm text-muted">Registered innovators · {TRACK_LABEL[t]}</p>
            <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
              {reports.innovators[t] ?? <span className="text-base font-normal text-muted">Only admins can see this</span>}
            </p>
            <p className="text-sm text-muted">{t === "staff" ? "Verified CEDA staff accounts" : "Citizen accounts"}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <ReportTableView table={reports.participation} exportHref={exportHref("participation")} />
        <ReportTableView table={reports.outcomes} exportHref={exportHref("outcomes")} />
        <ReportTableView table={reports.timelines} exportHref={exportHref("timelines")} />
        <ReportTableView table={reports.challenges} exportHref={exportHref("challenges")} />
        <div className="xl:col-span-2"><ReportTableView table={reports.sectors} exportHref={exportHref("sectors")} /></div>
        <div className="xl:col-span-2"><ReportTableView table={reports.impact} exportHref={exportHref("impact")} /></div>
      </div>

      <section className="card mt-6 p-5" aria-labelledby="h-chat">
        <h2 id="h-chat" className="text-lg">Live chat</h2>
        <p className="mt-1 text-muted">Chats handled, first-reply times and after-hours tickets are on the chat analytics page.</p>
        <Link href="/staff/chat/analytics" className="btn btn-secondary mt-3">Open chat analytics</Link>
      </section>
    </div>
  );
}

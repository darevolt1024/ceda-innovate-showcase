import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildReports, REPORT_KEYS, toCsv, type ReportKey } from "@/features/admin/reports";

/** CSV download of one report table. Admins and committee members only; read with their own RLS. */
export async function GET(_request: Request, ctx: RouteContext<"/api/admin/export/[report]">) {
  const { report } = await ctx.params;
  if (!(REPORT_KEYS as readonly string[]).includes(report)) {
    return new Response("There's no report with that name.", { status: 404 });
  }
  const session = await getSession();
  if (!session || session.isAnonymous) return new Response("Sign in to export reports.", { status: 401 });
  if (session.needsMfa) return new Response("Verify with your authenticator app first.", { status: 403 });
  const isAdmin = session.roles.includes("admin");
  if (!isAdmin && !session.roles.includes("committee")) return new Response("Only admins and committee members can export reports.", { status: 403 });

  const supabase = await createClient();
  const reports = await buildReports(supabase, { isAdmin });
  const table = reports[report as ReportKey];
  await supabase.rpc("log_event", { p_action: "report_exported", p_detail: { report, rows: table.rows.length } });

  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Gaborone" }).format(new Date());
  return new Response(toCsv(table), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ceda-innovate-${report}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

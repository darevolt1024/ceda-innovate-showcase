import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TRACK_LABEL } from "@/lib/format";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { findResource } from "@/features/admin/resources";
import { displayValue } from "@/features/admin/values";
import { untyped } from "@/features/admin/untyped";

export default async function ResourceListPage({ params, searchParams }: {
  params: Promise<{ resource: string }>;
  searchParams: Promise<{ track?: string; deleted?: string }>;
}) {
  const { resource: key } = await params;
  const { track, deleted } = await searchParams;
  const resource = findResource(key);
  if (!resource) notFound();
  await requireRole(["admin"], `/staff/admin/${key}`);

  const supabase = await createClient();
  const hasTrack = resource.fields.some((f) => f.name === "track_key");
  let query = untyped(supabase).from(resource.table).select("*");
  if (hasTrack && (track === "citizen" || track === "staff")) query = query.eq("track_key", track);
  for (const o of resource.orderBy) query = query.order(o.column, { ascending: o.ascending });
  const [{ data: rows, error }, { data: departments }] = await Promise.all([
    query.limit(500),
    supabase.from("departments").select("id,name"),
  ]);
  const deptMap = new Map((departments ?? []).map((d) => [d.id, d.name]));
  const list = (rows ?? []) as Record<string, unknown>[];
  const fieldByName = new Map(resource.fields.map((f) => [f.name, f]));

  const weightTotal = resource.table === "criteria"
    ? list.filter((r) => r.active).reduce((sum, r) => sum + Number(r.weight ?? 0), 0)
    : null;

  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/admin" />
      <p className="mb-2 text-sm"><Link href="/staff/admin">Configuration</Link></p>
      <PageTitle title={resource.title} intro={resource.description}>
        <Link href={`/staff/admin/${resource.key}/new`} className="btn btn-primary">Add {resource.singular}</Link>
      </PageTitle>

      {deleted && <p className="notice notice-pos mb-4" role="status">Deleted. The removal is recorded in the audit trail.</p>}
      {error && <p className="notice notice-neg mb-4" role="alert">We couldn&apos;t load this list: {error.message}</p>}

      {hasTrack && (
        <nav aria-label="Filter by track" className="mb-4 flex flex-wrap gap-2">
          {[["", "Both tracks"], ["citizen", TRACK_LABEL.citizen], ["staff", TRACK_LABEL.staff]].map(([value, label]) => {
            const active = (track ?? "") === value;
            return (
              <Link key={value} href={value ? `?track=${value}` : `/staff/admin/${resource.key}`}
                aria-current={active ? "page" : undefined}
                className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}>{label}</Link>
            );
          })}
        </nav>
      )}

      {weightTotal !== null && (
        <p className={`notice mb-4 ${weightTotal === 100 ? "notice-pos" : ""}`} role="status">
          Active weights total <strong>{weightTotal}%</strong>.{" "}
          {weightTotal === 100 ? "That's right." : "They should total 100% so weighted scores compare fairly."}
        </p>
      )}

      {list.length === 0 ? (
        <div className="card p-6">
          <p>Nothing here yet.</p>
          <Link href={`/staff/admin/${resource.key}/new`} className="btn btn-primary mt-3">Add {resource.singular}</Link>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <caption className="sr-only">{resource.title}</caption>
            <thead>
              <tr>
                {resource.listColumns.map((c) => <th key={c} scope="col">{fieldByName.get(c)?.label ?? (c === "updated_at" ? "Updated" : c)}</th>)}
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((row) => {
                const id = String(row[resource.pk]);
                return (
                  <tr key={id}>
                    {resource.listColumns.map((c, i) => (
                      <td key={c} className={c === "key" || c === "code" || c === "slug" ? "mono text-sm" : undefined}>
                        {i === 0 ? <span className="font-semibold">{displayValue(fieldByName.get(c), row[c], deptMap)}</span> : displayValue(fieldByName.get(c), row[c], deptMap)}
                      </td>
                    ))}
                    <td className="text-right">
                      <Link href={`/staff/admin/${resource.key}/${encodeURIComponent(id)}`} className="btn btn-secondary btn-sm">
                        Edit<span className="sr-only"> {String(row[resource.listColumns[0]] ?? "")}</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

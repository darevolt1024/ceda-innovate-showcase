import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { findResource, type Field } from "@/features/admin/resources";
import { ResourceForm } from "@/features/admin/resource-form";
import { rowToFormValues } from "@/features/admin/values";
import { untyped } from "@/features/admin/untyped";

export default async function ResourceEditPage({ params, searchParams }: {
  params: Promise<{ resource: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { resource: key, id: rawId } = await params;
  const { saved } = await searchParams;
  const resource = findResource(key);
  if (!resource) notFound();
  await requireRole(["admin"], `/staff/admin/${key}/${rawId}`);

  const id = decodeURIComponent(rawId);
  const isNew = id === "new";
  const supabase = await createClient();

  let row: Record<string, unknown> | null = null;
  if (!isNew) {
    const { data } = await untyped(supabase).from(resource.table).select("*").eq(resource.pk, id).maybeSingle();
    if (!data) notFound();
    row = data as Record<string, unknown>;
  }

  // Resolve select options that come from the database (departments).
  const { data: departments } = await supabase.from("departments").select("id,name").order("name");
  const fields: Field[] = resource.fields.map((f) =>
    f.optionsFrom === "departments" ? { ...f, options: (departments ?? []).map((d) => ({ value: d.id, label: d.name })) } : f,
  );
  const heading = isNew ? `Add ${resource.singular}` : String(row?.[resource.listColumns[0]] ?? `Edit ${resource.singular}`);

  return (
    <div className="container-page max-w-3xl py-8">
      <AdminNav current="/staff/admin" />
      <p className="mb-2 text-sm"><Link href="/staff/admin">Configuration</Link> / <Link href={`/staff/admin/${resource.key}`}>{resource.title}</Link></p>
      <PageTitle title={heading} intro={isNew ? resource.description : undefined} />
      {saved && <p className="notice notice-pos mb-4" role="status">Added. The change is recorded in the audit trail.</p>}
      <ResourceForm resourceKey={resource.key} id={isNew ? null : id} fields={fields} values={rowToFormValues(resource, row)} singular={resource.singular} />
    </div>
  );
}

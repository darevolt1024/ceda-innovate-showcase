import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { RoleButton, StaffForm } from "@/features/admin/settings-forms";

export const metadata: Metadata = { title: "Manage user" };

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireRole(["admin"], `/staff/admin/users/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: person }, { data: roles }, { data: allRoles }, { data: departments }, { data: branches }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, phone, is_staff, staff_verified_at, department_id, branch_id, created_at").eq("id", id).maybeSingle(),
    supabase.from("user_roles").select("role_key, granted_at").eq("user_id", id),
    supabase.from("roles").select("key, label, description, is_staff_role").order("is_staff_role").order("label"),
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("branches").select("id, name").order("name"),
  ]);
  if (!person) notFound();
  const held = new Map((roles ?? []).map((r) => [r.role_key, r.granted_at]));
  const isSelf = id === session.userId;

  return (
    <div className="container-page max-w-4xl py-8">
      <AdminNav current="/staff/admin" />
      <p className="mb-2 text-sm"><Link href="/staff/admin">Configuration</Link> / <Link href="/staff/admin/users">Users and roles</Link></p>
      <PageTitle title={person.full_name || "Name not given"} intro={`${person.email ?? ""} · registered ${formatDate(person.created_at)}`} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5" aria-labelledby="h-roles">
          <h2 id="h-roles" className="text-lg">Roles</h2>
          <p className="mt-1 text-sm text-muted">Staff roles need an authenticator app (MFA) before they work.{isSelf && " You can't remove your own roles."}</p>
          <ul className="mt-3">
            {(allRoles ?? []).map((r) => (
              <li key={r.key} className="flex flex-wrap items-start justify-between gap-3 border-b border-rule py-3 last:border-0">
                <div className="max-w-xs">
                  <p className="font-semibold">{r.label} {held.has(r.key) && <span className="chip chip-pos ml-1">Has role</span>}</p>
                  <p className="text-sm text-muted">{r.description}</p>
                  {held.get(r.key) && <p className="text-xs text-muted">Since {formatDate(held.get(r.key))}</p>}
                </div>
                {!(isSelf && held.has(r.key)) && <RoleButton userId={id} role={r.key} label={r.label} has={held.has(r.key)} />}
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5" aria-labelledby="h-staff">
          <h2 id="h-staff" className="text-lg">Staff account</h2>
          {person.staff_verified_at && <p className="mt-1 text-sm text-muted">Verified {formatDate(person.staff_verified_at, true)}</p>}
          <div className="mt-3">
            <StaffForm userId={id} isStaff={person.is_staff} verified={!!person.staff_verified_at}
              departmentId={person.department_id} branchId={person.branch_id}
              departments={departments ?? []} branches={branches ?? []} />
          </div>
        </section>
      </div>
    </div>
  );
}

import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";

export const metadata: Metadata = { title: "Users and roles" };

function clean(q: string) {
  return q.replace(/[,()*%\\:"']/g, " ").trim().slice(0, 80);
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  await requireRole(["admin"], "/staff/admin/users");
  const sp = await searchParams;
  const q = clean(sp.q ?? "");
  const unverified = sp.filter === "unverified";

  const supabase = await createClient();
  let query = supabase.from("profiles").select("id, full_name, email, is_staff, staff_verified_at").order("full_name").limit(50);
  if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`);
  if (unverified) query = query.eq("is_staff", true).is("staff_verified_at", null);
  const { data: people, error } = await query;

  const ids = (people ?? []).map((p) => p.id);
  const { data: roles } = ids.length ? await supabase.from("user_roles").select("user_id, role_key").in("user_id", ids) : { data: [] };
  const { data: roleLabels } = await supabase.from("roles").select("key, label");
  const label = new Map((roleLabels ?? []).map((r) => [r.key, r.label]));
  const rolesOf = (id: string) => (roles ?? []).filter((r) => r.user_id === id).map((r) => label.get(r.role_key) ?? r.role_key);

  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/admin" />
      <p className="mb-2 text-sm"><Link href="/staff/admin">Configuration</Link></p>
      <PageTitle title="Users and roles" intro="Find someone by name or email to change their roles or verify their staff account. Role changes are recorded in the audit trail." />

      <form method="get" role="search" className="mb-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label htmlFor="u-q" className="field-label">Name or email</label>
          <input id="u-q" name="q" defaultValue={q} className="input" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary">Search</button>
          <Link href="/staff/admin/users?filter=unverified" className="btn btn-secondary">Staff waiting for verification</Link>
        </div>
      </form>

      {error && <p className="notice notice-neg mb-4" role="alert">We couldn&apos;t search: {error.message}</p>}
      {(people ?? []).length === 0 ? (
        <div className="card p-6"><p>No one matches that search.</p><Link href="/staff/admin/users" className="btn btn-secondary mt-3">Show everyone</Link></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <caption className="sr-only">People</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Roles</th><th scope="col">Staff</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {people!.map((p) => (
                <tr key={p.id}>
                  <td><span className="font-semibold">{p.full_name || "Name not given"}</span><br /><span className="text-sm text-muted">{p.email}</span></td>
                  <td className="text-sm">{rolesOf(p.id).join(", ") || "–"}</td>
                  <td>{p.is_staff ? (p.staff_verified_at ? <span className="chip chip-pos">Verified</span> : <span className="chip chip-warn">Not verified</span>) : <span className="text-muted">No</span>}</td>
                  <td className="text-right"><Link href={`/staff/admin/users/${p.id}`} className="btn btn-secondary btn-sm">Manage<span className="sr-only"> {p.full_name}</span></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          {people!.length === 50 && <p className="p-3 text-sm text-muted">Showing the first 50. Search to narrow it down.</p>}
        </div>
      )}
    </div>
  );
}

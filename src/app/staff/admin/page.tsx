import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { RESOURCES } from "@/features/admin/resources";

export const metadata: Metadata = { title: "Configuration" };

const SPECIAL = [
  { href: "/staff/admin/users", title: "Users and roles", description: "Find people, grant or remove roles, and verify staff accounts." },
  { href: "/staff/admin/hours", title: "Chat hours and holidays", description: "When live chat is staffed, and the public holidays it closes for." },
  { href: "/staff/admin/requests", title: "Privacy requests", description: "Account deletion requests, with the 30-day deadline for each." },
  { href: "/staff/admin/ai", title: "AI switches and settings", description: "Turn each AI feature on or off, staff MFA, and evaluation mode." },
];

export default async function AdminIndexPage() {
  await requireRole(["admin"], "/staff/admin");
  const areas = [
    ...RESOURCES.map((r) => ({ href: `/staff/admin/${r.key}`, title: r.title, description: r.description })),
    ...SPECIAL,
  ];
  return (
    <div className="container-page py-8">
      <AdminNav current="/staff/admin" />
      <PageTitle title="Configuration" intro="Everything CEDA can change without a developer. Every change is recorded in the audit trail automatically by the database, including who made it and what it was before." />
      <ul className="grid gap-3 md:grid-cols-2">
        {areas.map((a) => (
          <li key={a.href}>
            <Link href={a.href} className="card block h-full p-5 no-underline hover:border-control">
              <h2 className="text-lg">{a.title}</h2>
              <p className="mt-1 text-sm text-muted">{a.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

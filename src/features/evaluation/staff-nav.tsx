import Link from "next/link";
import { getSession, type Role } from "@/lib/auth";

/**
 * Staff sub-navigation. Shows only the areas the signed-in person's roles can open.
 * Usage in any staff page (server component): <StaffNav current="/staff/pipeline" />
 */
type Item = { href: string; label: string; roles: Role[] };

export const STAFF_AREAS: Item[] = [
  { href: "/staff", label: "Staff home", roles: ["evaluator", "committee", "admin", "chat_agent", "branch_officer", "process_owner"] },
  { href: "/staff/evaluate", label: "Evaluate", roles: ["evaluator"] },
  { href: "/staff/committee", label: "Committee", roles: ["committee"] },
  { href: "/staff/pipeline", label: "Pipeline", roles: ["admin"] },
  { href: "/staff/admin", label: "Settings", roles: ["admin"] },
  { href: "/staff/reports", label: "Reports", roles: ["admin"] },
  { href: "/staff/audit", label: "Audit trail", roles: ["admin"] },
  { href: "/staff/chat", label: "Live chat", roles: ["chat_agent", "admin"] },
  { href: "/branch", label: "Branch desk", roles: ["branch_officer"] },
];

export async function StaffNav({ current }: { current?: string }) {
  const session = await getSession();
  if (!session) return null;
  const items = STAFF_AREAS.filter((i) => i.roles.some((r) => session.roles.includes(r)));
  if (items.length === 0) return null;

  // The longest matching prefix is the current area (so /staff/evaluate/123 highlights Evaluate).
  const active = current
    ? items.filter((i) => current === i.href || current.startsWith(i.href + "/")).sort((a, b) => b.href.length - a.href.length)[0]?.href
    : undefined;

  return (
    <nav aria-label="Staff areas" className="border-b border-border bg-surface">
      <ul className="container-page flex gap-1 overflow-x-auto py-1">
        {items.map((i) => {
          const isActive = i.href === active;
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold no-underline ${
                  isActive ? "border-primary text-text" : "border-transparent text-muted hover:text-text"
                }`}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

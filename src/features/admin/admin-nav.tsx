import Link from "next/link";

const LINKS = [
  { href: "/staff/pipeline", label: "Pipeline" },
  { href: "/staff/admin", label: "Configuration" },
  { href: "/staff/reports", label: "Reports" },
  { href: "/staff/audit", label: "Audit trail" },
];

/** Small section nav shared by the Innovation Unit admin screens. */
export function AdminNav({ current, showAdmin = true }: { current: string; showAdmin?: boolean }) {
  const links = showAdmin ? LINKS : LINKS.filter((l) => l.href === "/staff/reports");
  return (
    <nav aria-label="Innovation Unit" className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
      {links.map((l) => {
        const active = current === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 font-medium no-underline ${
              active ? "border-primary text-text" : "border-transparent text-muted hover:text-text"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Page heading used on every admin screen. */
export function PageTitle({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        <h1 className="text-2xl md:text-3xl">{title}</h1>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

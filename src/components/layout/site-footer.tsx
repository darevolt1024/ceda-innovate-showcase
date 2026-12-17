import Link from "next/link";

export function SiteFooter() {
  const cols = [
    { title: "Portal", links: [["/challenges", "Challenges"], ["/dashboard", "Public dashboard"], ["/awards", "Awards"], ["/receipt", "Check a receipt"]] },
    { title: "Help", links: [["/faq", "FAQs"], ["/support", "Support and response times"], ["/regulators", "Regulator contacts"], ["/status", "Service status and hosting"]] },
    { title: "About", links: [["/pages/about", "About CEDA Innovate"], ["/pages/privacy", "Privacy notice"], ["/pages/terms", "Terms of use"]] },
    { title: "Useful links", links: [
      ["https://www.ceda.co.bw", "CEDA main website"],
      ["https://www.cipa.co.bw", "CIPA: register a company"],
      ["https://www.burs.org.bw", "BURS: tax"],
      ["https://www.lea.co.bw", "LEA: business support"],
      ["https://www.statsbots.org.bw", "Statistics Botswana"],
    ] },
  ];
  return (
    <footer className="mt-16 border-t border-border bg-surface">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        {cols.map((c) => (
          <div key={c.title}>
            <h2 className="mb-3 text-sm font-semibold">{c.title}</h2>
            <ul className="space-y-2 text-sm">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  {href.startsWith("http") ? (
                    <a href={href} className="text-muted hover:text-text" target="_blank" rel="noopener noreferrer">{label}<span className="sr-only"> (opens in a new tab)</span></a>
                  ) : (
                    <Link href={href} className="text-muted hover:text-text">{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-rule">
        <div className="container-page flex flex-col gap-1 py-4 text-xs text-muted sm:flex-row sm:justify-between">
          <p>Citizen Entrepreneurial Development Agency. Finance. Develop. Sustain.</p>
        </div>
      </div>
    </footer>
  );
}

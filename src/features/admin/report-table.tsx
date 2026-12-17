import type { ReportTable } from "./reports";

/**
 * A report table with an optional bar in one column. The bar is decoration only
 * (aria-hidden); the number is always written next to it, so nothing depends on seeing the bar.
 */
export function ReportTableView({ table, exportHref }: { table: ReportTable; exportHref: string }) {
  const bar = table.barColumn;
  const totalRow = (r: (string | number | null)[]) => r[0] === "Total" || r[0] === "Both tracks";
  const max = bar === undefined ? 0 : Math.max(0, ...table.rows.filter((r) => !totalRow(r)).map((r) => Number(r[bar] ?? 0)));
  return (
    <section className="card min-w-0" aria-labelledby={`rt-${table.key}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 id={`rt-${table.key}`} className="text-lg">{table.title}</h2>
        <a href={exportHref} className="btn btn-secondary btn-sm" download>Export CSV<span className="sr-only">: {table.title}</span></a>
      </div>
      {table.rows.length === 0 ? (
        <p className="p-4 text-muted">No data yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>{table.columns.map((c, i) => <th key={c} scope="col" className={i > 0 && typeof table.rows[0][i] === "number" ? "text-right" : undefined}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((r, ri) => (
                <tr key={ri} className={totalRow(r) ? "font-semibold" : undefined}>
                  {r.map((v, i) => {
                    const numeric = typeof v === "number";
                    if (i === bar && !totalRow(r)) {
                      const pct = max > 0 && numeric ? Math.max(2, (v / max) * 100) : 0;
                      return (
                        <td key={i} className="min-w-40">
                          <span className="flex items-center gap-2">
                            <span aria-hidden="true" className="h-2.5 flex-1 overflow-hidden rounded-sm bg-raised">
                              <span className="block h-full bg-bar" style={{ width: `${pct}%` }} />
                            </span>
                            <span className="w-12 text-right tabular-nums">{v ?? "–"}</span>
                          </span>
                        </td>
                      );
                    }
                    return <td key={i} className={numeric ? "text-right tabular-nums" : undefined}>{i === 0 ? <span className="font-semibold">{v}</span> : v ?? "–"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {table.note && <p className="border-t border-rule px-4 py-3 text-sm text-muted">{table.note}</p>}
    </section>
  );
}

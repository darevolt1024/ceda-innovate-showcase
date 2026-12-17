/**
 * A plain HTML/CSS bar chart. Every bar has its value written next to it, and the
 * whole thing is a list, so screen readers read "Review: 5". Suppressed values
 * (null) draw a short hatched stub and say "fewer than 5".
 */
export type Bar = { label: string; value: number | null };

export function BarChart({ bars, label }: { bars: Bar[]; label: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value ?? 0));
  return (
    <ul aria-label={label} className="space-y-3">
      {bars.map((b) => {
        const suppressed = b.value === null;
        const width = suppressed ? 6 : ((b.value ?? 0) / max) * 100;
        return (
          <li key={b.label} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[9rem_1fr_7rem]">
            <span className="font-medium">{b.label}</span>
            <span className="h-3 rounded-[3px] bg-raised" aria-hidden="true">
              <span
                className={`block h-3 rounded-[3px] ${suppressed ? "bg-bar opacity-40" : "bg-bar"}`}
                style={{ width: `${width}%` }}
              />
            </span>
            <span className={`text-right tabular-nums ${suppressed ? "text-muted" : "font-semibold"}`}>
              {suppressed ? "fewer than 5" : b.value}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

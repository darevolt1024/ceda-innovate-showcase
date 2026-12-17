import { answerText, diffWords } from "./diff";

type Version = { version_no: number; title: string; summary: string; answers: unknown };

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** "What changed" between the last two versions, field by field. Unchanged fields are left out. */
export function VersionDiff({ before, after, labels }: { before: Version; after: Version; labels: Record<string, string> }) {
  const a = asRecord(before.answers);
  const b = asRecord(after.answers);
  const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));

  const fields = [
    { key: "title", label: "Title", old: before.title, now: after.title },
    { key: "summary", label: "Summary", old: before.summary, now: after.summary },
    ...keys.map((k) => ({ key: k, label: labels[k] ?? k.replace(/_/g, " "), old: answerText(a[k]), now: answerText(b[k]) })),
  ].filter((f) => f.old !== f.now);

  return (
    <div>
      <p className="text-sm text-muted">
        Version {before.version_no} to version {after.version_no}.{" "}
        <span className="inline-block rounded px-1 bg-neg-bg text-neg-ink line-through">Removed text</span>{" "}
        <span className="inline-block rounded px-1 bg-pos-bg text-pos-ink underline">Added text</span>
      </p>
      {fields.length === 0 ? (
        <p className="mt-3">No fields changed between these versions.</p>
      ) : (
        <dl className="mt-3 grid gap-4">
          {fields.map((f) => (
            <div key={f.key}>
              <dt className="font-semibold">{f.label}</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words">
                {diffWords(f.old, f.now).map((p, i) =>
                  p.kind === "removed" ? <del key={i} className="rounded bg-neg-bg px-0.5 text-neg-ink">{p.text}</del>
                  : p.kind === "added" ? <ins key={i} className="rounded bg-pos-bg px-0.5 text-pos-ink">{p.text}</ins>
                  : <span key={i}>{p.text}</span>,
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-4 text-sm text-muted">Each version has its own receipt. Version 1&apos;s receipt still proves when you first submitted.</p>
    </div>
  );
}

/**
 * A small word-level diff, used for the "What changed" panel between two versions.
 *
 * How it works: split both texts into words (keeping the spaces), find the
 * longest common subsequence of words with a classic dynamic-programming table,
 * then walk the table to label each word as kept, removed or added.
 */
export type DiffPart = { kind: "same" | "removed" | "added"; text: string };

// Above this many table cells we stop diffing word by word and show old vs new whole.
const MAX_CELLS = 2_000_000;

function words(s: string): string[] {
  // "a  b c" -> ["a", "  ", "b", " ", "c"]: spaces stay as their own tokens so the text reads back exactly.
  return s.match(/\s+|[^\s]+/g) ?? [];
}

export function diffWords(before: string, after: string): DiffPart[] {
  if (before === after) return before ? [{ kind: "same", text: before }] : [];
  const a = words(before);
  const b = words(after);
  if (a.length * b.length > MAX_CELLS) {
    return [
      ...(before ? [{ kind: "removed" as const, text: before }] : []),
      ...(after ? [{ kind: "added" as const, text: after }] : []),
    ];
  }

  // lcs[i][j] = length of the longest common subsequence of a[i..] and b[j..]
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], t: string) => {
    const last = parts[parts.length - 1];
    if (last && last.kind === kind) last.text += t;
    else parts.push({ kind, text: t });
  };

  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { push("same", a[i]); i++; j++; }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) { push("removed", a[i]); i++; }
    else { push("added", b[j]); j++; }
  }
  while (i < a.length) push("removed", a[i++]);
  while (j < b.length) push("added", b[j++]);
  return parts;
}

/** Answers can hold numbers, booleans or lists. Show them all as plain text. */
export function answerText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(answerText).join(", ");
  return JSON.stringify(v);
}

/** For an audit row, list only the fields that changed (all fields for inserts and deletes). */
export function changedFields(oldData: unknown, newData: unknown): { key: string; before: unknown; after: unknown }[] {
  const o = (oldData && typeof oldData === "object" ? oldData : {}) as Record<string, unknown>;
  const n = (newData && typeof newData === "object" ? newData : {}) as Record<string, unknown>;
  const keys = Array.from(new Set([...Object.keys(o), ...Object.keys(n)])).sort();
  return keys
    .filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    .filter((k) => !(oldData && newData && k === "updated_at")) // noise on every update
    .map((k) => ({ key: k, before: o[k], after: n[k] }));
}

export function showJson(v: unknown): string {
  if (v === undefined) return "–";
  if (typeof v === "string") return v.length > 400 ? v.slice(0, 400) + "…" : v;
  const s = JSON.stringify(v);
  return s.length > 400 ? s.slice(0, 400) + "…" : s;
}

import { formatDate } from "@/lib/format";
import { changedFields, showJson } from "./diff";

export type AuditEntry = {
  id: number; at: string; actor_id: string | null; action: string; table_name: string | null;
  row_id: string | null; idea_id: string | null; old_data: unknown; new_data: unknown;
};

const ACTION_LABEL: Record<string, string> = { insert: "Created", update: "Changed", delete: "Deleted" };

/** One audit entry with an expandable list of what changed. */
export function AuditRow({ entry, actor, ideaRef }: { entry: AuditEntry; actor: string; ideaRef?: string }) {
  const changes = changedFields(entry.old_data, entry.new_data);
  const what = ACTION_LABEL[entry.action] ? `${ACTION_LABEL[entry.action]} ${entry.table_name ?? ""}` : entry.action.replaceAll("_", " ");
  return (
    <li className="border-b border-rule py-3 last:border-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span>
          <span className={`font-semibold ${entry.action.includes("refused") ? "text-negative" : ""}`}>{what}</span>
          {ideaRef && <span className="mono ml-2 text-sm">{ideaRef}</span>}
          {entry.row_id && !ideaRef && <span className="mono ml-2 text-xs text-muted">{entry.row_id}</span>}
        </span>
        <span className="text-sm text-muted">{actor} · {formatDate(entry.at, true)}</span>
      </div>
      {changes.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-sm text-muted">
            {changes.length} {changes.length === 1 ? "field" : "fields"} {entry.action === "insert" ? "set" : entry.action === "delete" ? "removed" : "changed"}
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="table text-sm">
              <thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
              <tbody>
                {changes.map((c) => (
                  <tr key={c.key}>
                    <td className="mono">{c.key}</td>
                    <td className="mono break-all text-muted">{showJson(c.before)}</td>
                    <td className="mono break-all">{showJson(c.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </li>
  );
}

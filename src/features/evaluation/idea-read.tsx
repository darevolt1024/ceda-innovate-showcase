import { formatPula } from "@/lib/format";

/**
 * The submitted version of an idea, as evaluators and the committee read it.
 * Deliberately has no owner, submitter or branch fields: evaluators score blind.
 */
export type IdeaVersion = {
  title: string;
  summary: string;
  answers: Record<string, unknown>;
  facts: Record<string, unknown>;
};

export type Attachment = { id: string; filename: string; size_bytes: number };

const STAGE_TEXT: Record<string, string> = { idea: "Idea stage", startup: "Start-up", existing: "Existing business" };

function factRows(facts: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (typeof facts.is_business === "boolean") rows.push({ label: "Is it a business?", value: facts.is_business ? "Yes" : "No" });
  if (typeof facts.business_stage === "string") rows.push({ label: "Business stage", value: STAGE_TEXT[facts.business_stage] ?? facts.business_stage });
  if (typeof facts.citizen_ownership_pct === "number") rows.push({ label: "Citizen ownership", value: `${facts.citizen_ownership_pct}%` });
  if (typeof facts.funding_needed === "number") rows.push({ label: "Funding needed", value: formatPula(facts.funding_needed) });
  if (facts.collateral_shortfall === true) rows.push({ label: "Collateral", value: "Shortfall flagged" });
  if (facts.wants_equity === true) rows.push({ label: "Equity partner", value: "Wanted" });
  return rows;
}

export function IdeaRead({
  version,
  versionNo,
  fields,
  attachments,
  context,
}: {
  version: IdeaVersion;
  versionNo: number;
  fields: { key: string; label: string; kind: string }[];
  attachments: Attachment[];
  context: string;
}) {
  const answered = fields.filter((f) => {
    const v = version.answers[f.key];
    return v !== undefined && v !== null && String(v).trim() !== "";
  });
  const facts = factRows(version.facts ?? {});

  return (
    <article>
      <h3 className="text-xl">{version.title}</h3>
      <p className="mt-1 text-sm text-muted">{context} · version {versionNo}</p>

      <h4 className="mt-5 text-sm font-semibold text-muted">Summary</h4>
      <p className="mt-1 max-w-[68ch] whitespace-pre-line">{version.summary}</p>

      {answered.map((f) => {
        const raw = version.answers[f.key];
        const value = f.kind === "money" && !Number.isNaN(Number(raw)) ? formatPula(Number(raw)) : String(raw);
        return (
          <div key={f.key}>
            <h4 className="mt-5 text-sm font-semibold text-muted">{f.label}</h4>
            <p className="mt-1 max-w-[68ch] whitespace-pre-line">{value}</p>
          </div>
        );
      })}

      {facts.length > 0 && (
        <>
          <h4 className="mt-5 text-sm font-semibold text-muted">Key facts</h4>
          <dl className="mt-2 grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            {facts.map((f) => (
              <div key={f.label} className="contents">
                <dt className="text-muted">{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <h4 className="mt-5 text-sm font-semibold text-muted">Documents</h4>
      {attachments.length === 0 ? (
        <p className="mt-1 text-sm text-muted">No documents were attached.</p>
      ) : (
        <ul className="mt-1 grid gap-1 text-sm">
          {attachments.map((a) => (
            <li key={a.id}>
              <a href={`/api/uploads/${a.id}`} target="_blank" rel="noopener">{a.filename}</a>{" "}
              <span className="text-muted">({Math.max(1, Math.round(a.size_bytes / 1024))} KB, link expires after 60 seconds)</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/**
 * Scores side by side, from the idea_scorecard() database function.
 * Criteria are rows, evaluators are columns; a spread of 2 or more is flagged for discussion.
 */
export type Scorecard = {
  criteria: { key: string; label: string; weight: number; spread: number | null; scores: { evaluator: string; score: number; comment: string | null }[] }[] | null;
  evaluators: { evaluator: string; name: string; submitted_at: string | null; coi_status: string; overall_comment: string | null; weighted_total: number | null }[];
  weighted_mean: number | null;
};

export function ScorecardTable({
  card,
  viewerId,
  showNames,
}: {
  card: Scorecard;
  /** The evaluator looking at it; shown as "You". */
  viewerId?: string;
  /** Committee and admin see names; evaluators see "Evaluator 1, 2". */
  showNames: boolean;
}) {
  const submitted = card.evaluators.filter((e) => e.submitted_at && e.coi_status !== "declared");
  const criteria = card.criteria ?? [];
  const nameOf = (id: string, i: number) => (id === viewerId ? "You" : showNames ? submitted[i]?.name || `Evaluator ${i + 1}` : `Evaluator ${i + 1}`);
  const flagged = criteria.filter((c) => (c.spread ?? 0) >= 2);

  if (submitted.length === 0) return <p className="text-muted">No evaluator has submitted scores yet.</p>;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="table min-w-[32rem]">
          <caption className="sr-only">Scores by criterion and evaluator, 1 to 5</caption>
          <thead>
            <tr>
              <th scope="col">Criterion</th>
              <th scope="col" className="text-right">Weight</th>
              {submitted.map((e, i) => (
                <th key={e.evaluator} scope="col" className="text-center">{nameOf(e.evaluator, i)}</th>
              ))}
              <th scope="col">Spread</th>
            </tr>
          </thead>
          <tbody>
            {criteria.map((c) => (
              <tr key={c.key}>
                <th scope="row" className="text-left font-semibold text-text">{c.label}</th>
                <td className="text-right text-muted">{Number(c.weight)}%</td>
                {submitted.map((e) => {
                  const s = c.scores.find((x) => x.evaluator === e.evaluator);
                  return <td key={e.evaluator} className="text-center tabular-nums">{s?.score ?? "–"}</td>;
                })}
                <td>
                  {(c.spread ?? 0) >= 2 ? (
                    <span className="chip chip-warn">Scores differ: discuss</span>
                  ) : (
                    <span className="text-sm text-muted">{c.spread ?? 0}</span>
                  )}
                </td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="text-left text-text">Weighted total (out of 100)</th>
              <td />
              {submitted.map((e) => (
                <td key={e.evaluator} className="text-center font-semibold tabular-nums">{e.weighted_total ?? "–"}</td>
              ))}
              <td className="text-sm text-muted">{card.weighted_mean !== null ? `Mean ${card.weighted_mean}` : ""}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {flagged.length > 0 && (
        <p className="notice mt-3 text-sm">
          {flagged.length === 1 ? "1 criterion has" : `${flagged.length} criteria have`} scores 2 or more points apart: {flagged.map((c) => c.label.toLowerCase()).join(", ")}. Discuss before deciding.
        </p>
      )}

      <h3 className="mt-5 text-base">Evaluator comments</h3>
      <div className="mt-2 grid gap-3">
        {submitted.map((e, i) => {
          const notes = criteria
            .map((c) => ({ label: c.label, comment: c.scores.find((x) => x.evaluator === e.evaluator)?.comment }))
            .filter((n) => n.comment);
          return (
            <div key={e.evaluator} className="rounded-[6px] border border-rule p-3 text-sm">
              <b>{nameOf(e.evaluator, i)}</b>
              {e.overall_comment ? <p className="mt-1 whitespace-pre-line">{e.overall_comment}</p> : <p className="mt-1 text-muted">No overall comment.</p>}
              {notes.length > 0 && (
                <ul className="mt-2 grid gap-1">
                  {notes.map((n) => (
                    <li key={n.label}><span className="text-muted">{n.label}:</span> {n.comment}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

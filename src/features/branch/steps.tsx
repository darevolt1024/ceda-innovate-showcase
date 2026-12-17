/** The four steps of a branch-assisted submission, with the current one marked. */
const STEPS = ["Citizen and consent", "Confirm the code", "The idea", "Submitted"];

export function BranchSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="my-6 flex flex-wrap gap-x-6 gap-y-2 text-[0.9rem]" aria-label="Steps">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "current" : "todo";
        return (
          <li key={s} aria-current={state === "current" ? "step" : undefined} className={`flex items-center gap-2 ${state === "todo" ? "text-muted" : ""}`}>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full border text-[0.8rem] font-semibold ${
                state === "current" ? "border-primary bg-primary text-on-primary" : state === "done" ? "border-positive text-positive" : "border-control"
              }`}
            >
              {n}
            </span>
            <span className={state === "current" ? "font-semibold" : ""}>{s}</span>
            {state === "done" && <span className="sr-only">(done)</span>}
          </li>
        );
      })}
    </ol>
  );
}

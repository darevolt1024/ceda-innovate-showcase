import type { ActionState } from "./form-state";

/** Announces the result of a form action to screen readers and sighted users. */
export function FormMessage({ state }: { state: ActionState }) {
  return (
    <div aria-live="polite" role="status">
      {state.message && <p className={`notice ${state.ok ? "notice-pos" : "notice-neg"} mt-3`}>{state.message}</p>}
    </div>
  );
}

"use client";
import { useActionState } from "react";
import { claimIdea, type ClaimState } from "./actions";

export function ClaimForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<ClaimState, FormData>(claimIdea, {});
  return (
    <form action={formAction} className="mt-6 grid gap-4">
      <input type="hidden" name="token" value={token} />
      {state.error && <p className="notice notice-neg" role="alert">{state.error}</p>}
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Adding it to your account..." : "Add this idea to my account"}
        </button>
      </div>
    </form>
  );
}

"use client";
import { useActionState, startTransition, type FormEvent } from "react";
import { emptyState, type ActionState } from "./form-state";

/**
 * Wraps a server action for a form. Unlike <form action>, it does not clear the fields
 * after submitting, so people keep what they typed when validation fails.
 */
export function useFormAction(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState(action, emptyState);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    // Include the clicked submit button's name/value (used for "move to" buttons).
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.name) formData.set(submitter.name, submitter.value);
    startTransition(() => dispatch(formData));
  }
  return { state, onSubmit, pending };
}

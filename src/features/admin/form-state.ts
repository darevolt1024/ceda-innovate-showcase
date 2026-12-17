/** What every admin server action returns, so forms can show a message and field errors. */
export type ActionState = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
};

export const emptyState: ActionState = { ok: false, message: "" };

/** Turn a Postgres / PostgREST error into a sentence an admin can act on. */
export function friendlyDbError(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "23505":
      return "That key or name is already used. Choose a different one.";
    case "23503":
      return "Something else still uses this record, so it can't be removed. Mark it inactive instead.";
    case "23514":
    case "22P02":
      return "One of the values isn't allowed. Check the fields and try again.";
    case "42501":
      return error.message.startsWith("new row violates") || error.message.includes("permission denied")
        ? "You don't have permission to do that. Admin changes need an MFA-verified admin session."
        : error.message;
    default:
      return error.message;
  }
}

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The configuration screens edit many tables with one generic form, so the table name is a
 * plain string. The generated types can't follow that, so we drop to an untyped client here.
 * It is still the signed-in user's client: RLS and the audit triggers apply exactly the same.
 */
export function untyped(client: unknown): SupabaseClient {
  return client as SupabaseClient;
}

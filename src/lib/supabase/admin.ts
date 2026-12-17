import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

/**
 * Service-role client. Bypasses RLS, so use it ONLY for system jobs that have no user
 * (email outbox, upload scanning, health checks) and never with user-supplied filters
 * without checking access first through the user's own client.
 */
export function createAdminClient() {
  return createClient<Database, "ceda">(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    db: { schema: "ceda" },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

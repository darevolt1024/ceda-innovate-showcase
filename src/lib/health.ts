import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

export type Health = { status: "ok" | "degraded"; db_ms: number | null; time: string; region: string };

/**
 * Times one call to public_stats(), which anonymous visitors may already call, so it uses the
 * anon key (no service role, no user cookies) and reveals nothing new.
 * Shared by /api/health and the status page, so the page never has to fetch its own site.
 */
export async function checkHealth(): Promise<Health> {
  const supabase = createClient<Database, "ceda">(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    db: { schema: "ceda" },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const started = performance.now();
  let ok = false;
  try {
    const { error } = await supabase.rpc("public_stats");
    ok = !error;
  } catch {
    ok = false;
  }
  return {
    status: ok ? "ok" : "degraded",
    db_ms: ok ? Math.round(performance.now() - started) : null,
    time: new Date().toISOString(),
    region: process.env.VERCEL_REGION ?? "local",
  };
}

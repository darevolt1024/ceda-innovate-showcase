import { checkHealth } from "@/lib/health";

/**
 * GET /api/health: a cheap live check for an uptime monitor (and the daily cron that keeps the
 * free database awake). Never cached: every request measures the database again.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const health = await checkHealth();
  return Response.json(health, {
    status: health.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

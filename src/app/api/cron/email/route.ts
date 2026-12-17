import { sendQueuedEmails } from "@/lib/email/outbox";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/cron/email: the daily job. Vercel Cron calls it with "Authorization: Bearer <CRON_SECRET>".
 * 1. Withdraws ideas that got no reply to a feedback question within 30 days.
 * 2. Sends anything left in the email outbox (actions send their own emails at once; this is the backstop),
 *    including the "withdrawn" notices from step 1.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  const { data: withdrawn, error } = await createAdminClient().rpc("withdraw_stale_feedback");
  try {
    // A failed withdrawal must not stop email delivery; it is reported and retried tomorrow.
    return Response.json({ withdrawn: error ? `failed: ${error.message}` : withdrawn, ...(await sendQueuedEmails()) });
  } catch {
    return Response.json({ error: "Could not read the outbox" }, { status: 500 });
  }
}

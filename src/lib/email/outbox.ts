import { appUrl as siteUrl } from "@/lib/app-url";
import "server-only";
import { after } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Email outbox worker. Runs right after any action that queues email (sendEmailsSoon) and from
 * the daily cron at GET /api/cron/email as a backstop for retries.
 * It takes up to 25 queued rows from email_outbox, renders a plain-text email and sends it with Resend. Emails carry a reference and a link only, never idea content.
 * Without RESEND_API_KEY (local development) rows are marked 'skipped'.
 */

const BATCH = 25;
const MAX_ATTEMPTS = 3;

type Payload = Record<string, unknown>;
type Email = { subject: string; text: string };

function render(template: string, payload: Payload, appUrl: string): Email | null {
  const str = (k: string) => (typeof payload[k] === "string" ? (payload[k] as string) : "");
  switch (template) {
    case "status_update": {
      // Deliberately no title or body text: only the reference and a sign-in link.
      const ref = str("ref") || "your idea";
      const link = str("link") || "/portal";
      return {
        subject: `Update on ${ref}`,
        text: `There's an update on your idea ${ref}. Sign in to see it: ${appUrl}${link}\n\nCEDA Innovate`,
      };
    }
    case "assisted_consent_code":
      return {
        subject: "Your CEDA consent code",
        text:
          `Dumela${str("name") ? ` ${str("name")}` : ""},\n\n` +
          `A CEDA branch officer is submitting an idea for you. If you agree, read this code out to them:\n\n` +
          `${str("code")}\n\nThe code expires in 15 minutes. If you did not ask for this, ignore this email.\n\nCEDA Innovate`,
      };
    case "assisted_claim": {
      const ref = str("ref") || "your idea";
      return {
        subject: `Claim your idea ${ref}`,
        text:
          `A CEDA branch submitted your idea ${ref} for you. Create an account or sign in with this email address, ` +
          `then open this link to take ownership and follow its progress:\n\n` +
          `${appUrl}/portal/claim?token=${encodeURIComponent(str("token"))}\n\nThe link works once. CEDA Innovate`,
      };
    }
    default:
      return null;
  }
}

export async function sendQueuedEmails() {
  const admin = createAdminClient();
  const appUrl = siteUrl();
  const from = process.env.EMAIL_FROM ?? "CEDA Innovate <notify@localhost>";
  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

  const { data: rows, error } = await admin
    .from("email_outbox")
    .select("id, to_email, template, payload, attempts")
    .eq("status", "queued")
    .order("created_at")
    .limit(BATCH);
  if (error) throw new Error("Could not read the email outbox");

  const result = { sent: 0, failed: 0, skipped: 0, retry: 0 };
  for (const row of rows ?? []) {
    const attempts = row.attempts + 1;
    // Claim the row so a parallel run (cron and an action) can't send it twice.
    // shortcut: a crash mid-send leaves the row 'sending'; requeue it by hand if that ever happens.
    const { data: claimed } = await admin.from("email_outbox").update({ status: "sending", attempts })
      .eq("id", row.id).eq("status", "queued").select("id");
    if (!claimed?.length) continue;
    const email = render(row.template, (row.payload ?? {}) as Payload, appUrl);

    if (!email) {
      await admin.from("email_outbox").update({ status: "failed", attempts, last_error: `unknown template ${row.template}` }).eq("id", row.id);
      result.failed++;
      continue;
    }
    if (!resend) {
      await admin.from("email_outbox").update({ status: "skipped", attempts, last_error: "no provider configured" }).eq("id", row.id);
      result.skipped++;
      continue;
    }

    try {
      const { error: sendError } = await resend.emails.send({ from, to: row.to_email, subject: email.subject, text: email.text });
      if (sendError) throw new Error(sendError.message);
      await admin.from("email_outbox").update({ status: "sent", attempts, last_error: null, sent_at: new Date().toISOString() }).eq("id", row.id);
      result.sent++;
    } catch (e) {
      // Leave it queued for the next run until it has failed MAX_ATTEMPTS times.
      const giveUp = attempts >= MAX_ATTEMPTS;
      await admin
        .from("email_outbox")
        .update({ status: giveUp ? "failed" : "queued", attempts, last_error: e instanceof Error ? e.message.slice(0, 500) : "send failed" })
        .eq("id", row.id);
      if (giveUp) result.failed++;
      else result.retry++;
    }
  }

  return { processed: rows?.length ?? 0, ...result };
}

/** Send whatever the database just queued, after the response has gone out (never blocks the user). */
export function sendEmailsSoon() {
  after(async () => {
    try {
      await sendQueuedEmails();
    } catch (e) {
      console.error("email outbox", e); // the daily cron retries anything left queued
    }
  });
}

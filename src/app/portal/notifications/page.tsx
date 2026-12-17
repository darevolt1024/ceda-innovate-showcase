import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { markAllRead } from "@/features/idea-detail/actions";
import { LiveRefresh } from "@/features/idea-detail/live-refresh";

export const metadata = { title: "Alerts" };

/** Only follow links that stay inside the portal. */
function safeLink(link: string | null): string | null {
  return link && link.startsWith("/") && !link.startsWith("//") ? link : null;
}

export default async function NotificationsPage() {
  const session = await requireUser("/portal/notifications");
  const supabase = await createClient();
  const { data } = await supabase.from("notifications")
    .select("id, title, body, link, read_at, created_at")
    .eq("user_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(100);
  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="container-page max-w-3xl py-8 sm:py-10">
      <LiveRefresh userId={session.userId} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">Alerts</h1>
          <p className="mt-1 text-muted" aria-live="polite">{unread === 0 ? "You're up to date." : `${unread} unread`}</p>
        </div>
        {unread > 0 && (
          <form action={markAllRead}>
            <button type="submit" className="btn btn-secondary">Mark all as read</button>
          </form>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card mt-6 p-6">
          <p>You have no alerts yet. We&apos;ll tell you here whenever your idea moves on.</p>
          <p className="mt-3"><Link href="/portal" className="btn btn-primary">Go to my ideas</Link></p>
        </div>
      ) : (
        <ul className="card mt-6 divide-y divide-border">
          {items.map((n) => {
            const href = safeLink(n.link);
            return (
              <li key={n.id} className={`p-4 ${n.read_at ? "" : "bg-raised"}`}>
                <div className="flex items-start gap-3">
                  <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-primary"}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">
                      {!n.read_at && <span className="sr-only">Unread: </span>}
                      {href ? <Link href={href} className="underline">{n.title}</Link> : n.title}
                    </p>
                    {n.body && <p className="mt-0.5 break-words">{n.body}</p>}
                    <p className="mt-1 text-sm text-muted">{formatDate(n.created_at, true)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-sm text-muted">Email alerts never contain your idea. Change what we email you in <Link href="/portal/account" className="underline">your account</Link>.</p>
    </div>
  );
}

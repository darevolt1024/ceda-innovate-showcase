import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StageChip } from "@/components/ui/stage-chip";
import { formatDate, TRACK_LABEL } from "@/lib/format";

export const metadata: Metadata = { title: "My ideas" };

export default async function PortalHome() {
  const session = await requireUser("/portal");
  const supabase = await createClient();

  const [{ data: ideas }, { count: unread }, { data: profile }] = await Promise.all([
    supabase.from("ideas").select("id, ref, title, track_key, stage_key, updated_at")
      .eq("owner_id", session.userId).order("updated_at", { ascending: false }),
    supabase.from("notifications").select("id", { count: "exact", head: true })
      .eq("user_id", session.userId).is("read_at", null),
    supabase.from("profiles").select("is_staff, staff_verified_at").eq("id", session.userId).maybeSingle(),
  ]);

  // Drafts first, then ideas waiting on you, then the rest by last update.
  const order = (stage: string) => (stage === "draft" ? 0 : stage === "feedback" ? 1 : 2);
  const list = [...(ideas ?? [])].sort((a, b) => order(a.stage_key) - order(b.stage_key));
  const isVerifiedStaff = !!profile?.is_staff && !!profile.staff_verified_at;
  const firstName = session.profile?.full_name?.split(" ")[0];

  return (
    <div className="container-page py-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl">{firstName ? `Welcome back, ${firstName}` : "My ideas"}</h1>
          <p className="mt-1 text-muted">Your drafts and submitted ideas, and where each one is.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/portal/notifications" className="btn btn-secondary">
            Notifications
            {!!unread && unread > 0 && <span className="chip chip-accent">{unread} new</span>}
          </Link>
          <Link href="/portal/account" className="btn btn-secondary">Email alerts and account</Link>
          <Link href="/portal/ideas/new" className="btn btn-primary">Submit a new idea</Link>
        </div>
      </div>

      {isVerifiedStaff && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <p>
            <span className="font-semibold">Improve CEDA.</span>{" "}
            <span className="text-muted">You have a verified staff account, so you can also suggest a better way for CEDA to work.</span>
          </p>
          <Link href="/portal/ideas/new?track=staff" className="btn btn-secondary btn-sm">Start a staff idea</Link>
        </div>
      )}

      <section aria-labelledby="ideas-h" className="mt-8">
        <h2 id="ideas-h" className="text-xl">My ideas</h2>
        {list.length === 0 ? (
          <div className="card mt-3 p-6">
            <p>You haven&apos;t started an idea yet.</p>
            <Link href="/portal/ideas/new" className="btn btn-primary mt-4">Submit a new idea</Link>
          </div>
        ) : (
          <ul className="card mt-3 divide-y divide-rule">
            {list.map((i) => {
              const editable = i.stage_key === "draft";
              const href = editable ? `/portal/ideas/${i.id}/edit` : `/portal/ideas/${i.id}`;
              return (
                <li key={i.id} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                      <span className="mono">{i.ref}</span>
                      <span>{TRACK_LABEL[i.track_key] ?? i.track_key}</span>
                      <span>Updated {formatDate(i.updated_at)}</span>
                    </p>
                    <p className="mt-1 truncate font-semibold">
                      <Link href={href} className="no-underline hover:underline">{i.title.trim() || "Untitled draft"}</Link>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StageChip stage={i.stage_key} />
                    {editable && <Link href={href} className="btn btn-secondary btn-sm">Continue</Link>}
                    {i.stage_key === "feedback" && <Link href={`/portal/ideas/${i.id}/edit`} className="btn btn-primary btn-sm">Answer CEDA</Link>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

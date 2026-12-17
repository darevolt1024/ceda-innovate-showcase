import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NewIdeaForm, type OpenChallenge } from "@/features/wizard/new-idea-form";

export const metadata: Metadata = { title: "Submit a new idea" };

export default async function NewIdeaPage({ searchParams }: { searchParams: Promise<{ challenge?: string; track?: string }> }) {
  const sp = await searchParams;
  const next = sp.challenge ? `/portal/ideas/new?challenge=${encodeURIComponent(sp.challenge)}` : "/portal/ideas/new";
  const session = await requireUser(next);
  const supabase = await createClient();

  const nowIso = new Date().toISOString();
  const [{ data: profile }, { data: rows }] = await Promise.all([
    supabase.from("profiles").select("is_staff, staff_verified_at").eq("id", session.userId).maybeSingle(),
    supabase.from("challenges").select("id, title, problem, track_key, closes_at")
      .eq("status", "published").lte("opens_at", nowIso).gt("closes_at", nowIso).order("closes_at"),
  ]);

  const canUseStaffTrack = !!profile?.is_staff && !!profile.staff_verified_at;
  const challenges: OpenChallenge[] = (rows ?? []).filter((c) => c.track_key === "citizen" || canUseStaffTrack);

  // ?challenge=<id> picks the track and the challenge for you.
  const preset = challenges.find((c) => c.id === sp.challenge) ?? null;
  const initialTrack: "citizen" | "staff" = preset
    ? (preset.track_key as "citizen" | "staff")
    : sp.track === "staff" && canUseStaffTrack ? "staff" : "citizen";

  return (
    <div className="container-page max-w-3xl py-8 md:py-10">
      <p className="text-sm"><Link href="/portal" className="underline underline-offset-2">My ideas</Link></p>
      <h1 className="mt-2 text-2xl md:text-3xl">Submit a new idea</h1>
      <p className="mt-2 text-muted">Start with where your idea fits. Then we walk you through six short steps, and you get a timestamped receipt when you submit.</p>
      {sp.challenge && !preset && (
        <p className="notice mt-4">That challenge is closed or not open to you. You can still submit an open idea.</p>
      )}
      <div className="mt-6">
        <NewIdeaForm
          canUseStaffTrack={canUseStaffTrack}
          challenges={challenges}
          initialTrack={initialTrack}
          initialChallengeId={preset?.id ?? null}
        />
      </div>
    </div>
  );
}

import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Challenge = {
  id: string;
  track_key: string;
  title: string;
  problem: string;
  priority_link: string | null;
  success_measure: string | null;
  opens_at: string;
  closes_at: string;
  status: string;
};

export type ChallengeState = "open" | "closes_soon" | "closed";

const COLUMNS = "id,track_key,title,problem,priority_link,success_measure,opens_at,closes_at,status";
const SOON_DAYS = 14;

/** Closed if CEDA closed it or the closing time has passed; "closes soon" in the last 14 days. */
export function challengeState(c: Challenge, now = new Date()): ChallengeState {
  const closes = new Date(c.closes_at);
  if (c.status !== "published" || closes <= now) return "closed";
  const daysLeft = (closes.getTime() - now.getTime()) / 86_400_000;
  return daysLeft <= SOON_DAYS ? "closes_soon" : "open";
}

export function daysLeft(c: Challenge, now = new Date()): number {
  return Math.max(0, Math.ceil((new Date(c.closes_at).getTime() - now.getTime()) / 86_400_000));
}

export const STATE_CHIP: Record<ChallengeState, { label: string; className: string }> = {
  open: { label: "Open", className: "chip chip-pos" },
  closes_soon: { label: "Closes soon", className: "chip chip-warn" },
  closed: { label: "Closed", className: "chip" },
};

/** All challenges the public can see (RLS hides drafts), soonest closing first, closed ones last. */
export async function listChallenges(): Promise<Challenge[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("challenges").select(COLUMNS).order("closes_at", { ascending: true });
  const rows = (data ?? []) as Challenge[];
  const now = new Date();
  return [...rows.filter((c) => challengeState(c, now) !== "closed"), ...rows.filter((c) => challengeState(c, now) === "closed").reverse()];
}

export async function openChallenges(): Promise<Challenge[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("challenges")
    .select(COLUMNS)
    .eq("status", "published")
    .gt("closes_at", new Date().toISOString())
    .order("closes_at", { ascending: true });
  return (data ?? []) as Challenge[];
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  // Reject anything that is not a UUID before it reaches the database.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("challenges").select(COLUMNS).eq("id", id).maybeSingle();
  return (data as Challenge | null) ?? null;
}

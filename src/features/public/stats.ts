import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * The public_stats() rpc returns JSON. Counts under 5 come back as null so no single
 * idea can be followed; we show those as "fewer than 5". A stage that is missing
 * from the JSON has no ideas at all, so it counts as 0.
 */
export type TrackStats = { label: string; total: number | null; stages: Record<string, number | null> };
export type PublicStats = {
  total: number | null;
  tracks: Record<string, TrackStats>;
  open_challenges: number;
  awarded: number;
  median_days_to_decision: number | null;
  suppressed_below: number;
  generated_at: string;
};

/** The five stages the public sees, in order. "Closed" (declined, withdrawn) is shown separately. */
export const PUBLIC_STAGES = ["Submission", "Review", "Feedback", "Approval", "Award"] as const;

export async function getPublicStats(): Promise<PublicStats | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("public_stats");
  if (error || !data) return null;
  return data as unknown as PublicStats;
}

/** Text for a count that may be suppressed. */
export function countText(n: number | null | undefined): string {
  if (n === null) return "fewer than 5";
  if (n === undefined) return "0";
  return String(n);
}

/** Count of ideas in one public stage for one track: null = suppressed, 0 = none. */
export function stageCount(track: TrackStats | undefined, stage: string): number | null {
  if (!track) return 0;
  if (!(stage in track.stages)) return 0;
  return track.stages[stage];
}

/**
 * Where an innovator lives, asked once at sign-up (optional). Used only for totals that
 * committee members and reviewers see (Reach by district). Must match the check in migration 27.
 * The 10 districts, then the town councils.
 */
export const DISTRICTS = [
  "Central", "Chobe", "Ghanzi", "Kgalagadi", "Kgatleng", "Kweneng", "North-East", "North-West", "South-East", "Southern",
  "Gaborone", "Francistown", "Jwaneng", "Lobatse", "Selebi-Phikwe", "Sowa Town",
] as const;

/** A known district, or null for blank / "prefer not to say" / anything unexpected. */
export const toDistrict = (v: unknown): string | null =>
  typeof v === "string" && (DISTRICTS as readonly string[]).includes(v) ? v : null;

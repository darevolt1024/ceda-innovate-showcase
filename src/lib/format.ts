/** Formatting helpers. All times are shown in Gaborone time (Africa/Gaborone, UTC+2). */
const TZ = "Africa/Gaborone";

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, day: "numeric", month: "short", year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(new Date(iso));
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export function formatPula(n: number | null | undefined): string {
  if (n === null || n === undefined) return "";
  return "P" + new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(n);
}

export function daysBetween(a: string, b: string | Date = new Date()): number {
  return Math.floor((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
}

/** Visual tone for each internal stage. Status colours never come from the brand palette. */
export const STAGE_TONE: Record<string, "neutral" | "info" | "warn" | "pos" | "neg" | "accent"> = {
  draft: "neutral", submitted: "info", screening: "info", evaluation: "info", adjudication: "info",
  feedback: "warn", approved: "pos", piloting: "pos", implemented: "pos", awarded: "accent",
  declined: "neg", under_review: "warn", withdrawn: "neutral",
};

export const STAGE_LABEL: Record<string, string> = {
  draft: "Draft", submitted: "Submitted", screening: "Screening", evaluation: "Evaluation",
  adjudication: "Committee", feedback: "Action needed", approved: "Approved: next step",
  piloting: "Piloting / in progress", implemented: "Implemented", awarded: "Awarded",
  declined: "Declined", under_review: "Decision under review", withdrawn: "Withdrawn",
};

export const TRACK_LABEL: Record<string, string> = { citizen: "Grow Botswana", staff: "Improve CEDA" };

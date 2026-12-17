/** Shapes returned by /api/ai/brief and /api/ai/coach (shared by the routes and the panels). */

export type EvaluatorBrief = {
  summary: string;
  criteria: { key: string; label: string; quotes: string[]; missing: string }[];
  challenge_fit_quotes: string[];
  quotes_dropped: number;
  redactions: number;
  generated_at: string;
};

export type CoachResult = {
  completeness: string[];
  criteria: { key: string; strength: "weak" | "ok" | "strong"; tip: string }[];
  questions: string[];
  route_suggestion: { label: string; note: string };
};

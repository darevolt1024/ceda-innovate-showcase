"use client";
import { useActionState, useState } from "react";
import { formatDate } from "@/lib/format";
import { createDraft, type CreateDraftState } from "./actions";

export type OpenChallenge = { id: string; title: string; problem: string; track_key: string; closes_at: string };

const TRACKS = [
  { key: "citizen", name: "Grow Botswana", text: "A business or community idea. Measured in jobs, citizen ownership, and support for young people and women." },
  { key: "staff", name: "Improve CEDA", text: "For CEDA staff. Make CEDA's own processes better. Measured in hours and pula saved, tried at one branch first." },
];

const cardClass =
  "grid cursor-pointer gap-1.5 rounded-[6px] border border-control bg-surface p-4 has-checked:border-primary has-checked:bg-raised has-checked:shadow-[inset_0_0_0_1px_var(--primary)] has-focus-visible:outline-2 has-focus-visible:outline-primary";

/** Step 1 of a new idea: pick the track, then a challenge or an open idea. Creating it saves a draft. */
export function NewIdeaForm(props: {
  canUseStaffTrack: boolean;
  challenges: OpenChallenge[];
  initialTrack: "citizen" | "staff";
  initialChallengeId: string | null;
}) {
  const { canUseStaffTrack, challenges } = props;
  const [track, setTrack] = useState(props.initialTrack);
  const [mode, setMode] = useState<"challenge" | "open">(props.initialChallengeId ? "challenge" : "open");
  const [challengeId, setChallengeId] = useState(props.initialChallengeId ?? "");
  const [state, formAction, pending] = useActionState<CreateDraftState, FormData>(createDraft, {});

  const trackChallenges = challenges.filter((c) => c.track_key === track);
  const chosen = trackChallenges.find((c) => c.id === challengeId);

  return (
    <form action={formAction} className="card grid gap-8 p-5 md:p-6">
      <fieldset>
        <legend className="field-label text-base">Which track is this idea for?</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {TRACKS.map((t) => {
            const disabled = t.key === "staff" && !canUseStaffTrack;
            return (
              <label key={t.key} className={`${cardClass} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}>
                <input
                  type="radio"
                  name="track"
                  value={t.key}
                  className="sr-only"
                  checked={track === t.key}
                  disabled={disabled}
                  onChange={() => { setTrack(t.key as "citizen" | "staff"); setChallengeId(""); }}
                />
                <span className="font-display text-lg font-semibold">{t.name}</span>
                <span className="text-sm text-muted">{t.text}</span>
              </label>
            );
          })}
        </div>
        {!canUseStaffTrack && (
          <p className="field-help">Improve CEDA is for verified CEDA staff accounts. If you work at CEDA, ask the Innovation Unit to verify your account.</p>
        )}
      </fieldset>

      <fieldset>
        <legend className="field-label text-base">Are you answering a CEDA challenge?</legend>
        <p className="field-help mt-0 mb-2">Challenges are calls from CEDA on a set problem, open for a limited time.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={cardClass}>
            <input type="radio" name="mode" value="challenge" className="sr-only" checked={mode === "challenge"} onChange={() => setMode("challenge")} />
            <span className="font-semibold">Answer a challenge</span>
            <span className="text-sm text-muted">{trackChallenges.length === 0 ? "No challenges are open on this track right now." : `${trackChallenges.length} open on this track`}</span>
          </label>
          <label className={cardClass}>
            <input type="radio" name="mode" value="open" className="sr-only" checked={mode === "open"} onChange={() => setMode("open")} />
            <span className="font-semibold">Open idea</span>
            <span className="text-sm text-muted">Any idea that fits the track.</span>
          </label>
        </div>

        {mode === "challenge" && (
          <div className="mt-4">
            {trackChallenges.length === 0 ? (
              <p className="notice notice-info">There are no open challenges on this track. Choose Open idea to continue.</p>
            ) : (
              <>
                <label htmlFor="challenge_id" className="field-label">Challenge</label>
                <select id="challenge_id" name="challenge_id" className="input" value={challengeId} onChange={(e) => setChallengeId(e.target.value)} required>
                  <option value="">Choose a challenge</option>
                  {trackChallenges.map((c) => (
                    <option key={c.id} value={c.id}>{c.title} (closes {formatDate(c.closes_at)})</option>
                  ))}
                </select>
                {chosen && <p className="field-help">{chosen.problem}</p>}
              </>
            )}
          </div>
        )}
      </fieldset>

      {state.error && <p className="notice notice-neg" role="alert">{state.error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending || (mode === "challenge" && trackChallenges.length === 0)}>
          {pending ? "Starting your draft..." : "Start my idea"}
        </button>
        <span className="text-sm text-muted">We save your draft as you go. Only you can see it until you submit.</span>
      </div>
    </form>
  );
}

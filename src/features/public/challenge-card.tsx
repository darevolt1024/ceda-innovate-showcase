import Link from "next/link";
import { formatDate, TRACK_LABEL } from "@/lib/format";
import { challengeState, daysLeft, STATE_CHIP, type Challenge } from "./challenges";

export function ChallengeCard({ c, headingLevel = "h3" }: { c: Challenge; headingLevel?: "h2" | "h3" }) {
  const state = challengeState(c);
  const chip = STATE_CHIP[state];
  const Heading = headingLevel;
  return (
    <article className="card flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip">{TRACK_LABEL[c.track_key] ?? c.track_key}</span>
        <span className={chip.className}>{chip.label}</span>
      </div>
      <Heading className="text-lg">
        <Link href={`/challenges/${c.id}`} className="no-underline hover:underline">{c.title}</Link>
      </Heading>
      {c.priority_link && <p className="text-sm text-muted">CEDA priority: {c.priority_link}</p>}
      <p className="text-[0.95rem]">{c.problem}</p>
      <p className="mt-auto pt-2 text-sm text-muted">
        {state === "closed"
          ? <>Closed {formatDate(c.closes_at)}</>
          : <>Closes {formatDate(c.closes_at, true)} Gaborone time, {daysLeft(c)} days left</>}
      </p>
    </article>
  );
}

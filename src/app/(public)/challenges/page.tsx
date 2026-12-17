import Link from "next/link";
import { ChallengeCard } from "@/features/public/challenge-card";
import { challengeState, listChallenges } from "@/features/public/challenges";
import { PageHead } from "@/features/public/page-head";
import { viaRegister } from "@/features/auth/schemas";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "CEDA challenges" };

export default async function ChallengesPage() {
  const all = await listChallenges();
  const newIdea = viaRegister("/portal/ideas/new", await isSignedIn());
  const open = all.filter((c) => challengeState(c) !== "closed");
  const closed = all.filter((c) => challengeState(c) === "closed");

  return (
    <>
      <PageHead
        title="CEDA challenges"
        intro="Time-boxed calls from CEDA, each tied to a CEDA priority. Pick one and answer it, or submit an open idea at any time."
      />
      <div className="container-page space-y-12 py-10">
        <section aria-labelledby="open-h">
          <h2 id="open-h" className="text-2xl">Open now</h2>
          {open.length > 0 ? (
            <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {open.map((c) => <ChallengeCard key={c.id} c={c} />)}
            </div>
          ) : (
            <p className="mt-4">There are no open challenges right now. <Link href={newIdea} className="underline">Submit an open idea</Link>.</p>
          )}
        </section>

        {closed.length > 0 && (
          <section aria-labelledby="closed-h">
            <h2 id="closed-h" className="text-2xl">Closed</h2>
            <p className="mt-1 text-muted">These no longer take new ideas. Ideas already submitted are still being reviewed.</p>
            <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {closed.map((c) => <ChallengeCard key={c.id} c={c} />)}
            </div>
          </section>
        )}

        <p className="text-muted">
          Have an idea that doesn&apos;t fit a challenge? <Link href={newIdea} className="text-text underline">Submit an open idea</Link>.
        </p>
      </div>
    </>
  );
}

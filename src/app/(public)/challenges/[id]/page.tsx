import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, TRACK_LABEL } from "@/lib/format";
import { challengeState, daysLeft, getChallenge, STATE_CHIP } from "@/features/public/challenges";
import { PageHead } from "@/features/public/page-head";
import { viaRegister } from "@/features/auth/schemas";
import { isSignedIn } from "@/lib/auth";

export async function generateMetadata({ params }: PageProps<"/challenges/[id]">) {
  const { id } = await params;
  const c = await getChallenge(id);
  return { title: c ? c.title : "Challenge not found" };
}

export default async function ChallengePage({ params }: PageProps<"/challenges/[id]">) {
  const { id } = await params;
  const c = await getChallenge(id);
  if (!c) notFound();

  const state = challengeState(c);
  const chip = STATE_CHIP[state];
  const isStaff = c.track_key === "staff";
  const signedIn = await isSignedIn();
  const answerHref = viaRegister(`/portal/ideas/new?challenge=${c.id}`, signedIn);

  return (
    <>
      <PageHead title={c.title} back={{ href: "/challenges", label: "All challenges" }}>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="chip">{TRACK_LABEL[c.track_key] ?? c.track_key}</span>
          <span className={chip.className}>{chip.label}</span>
        </div>
        {state === "closed" ? (
          <p className="notice mt-6 max-w-2xl">
            This challenge closed on {formatDate(c.closes_at)} and no longer takes new ideas. You can still <Link href={viaRegister("/portal/ideas/new", signedIn)} className="underline">submit an open idea</Link>.
          </p>
        ) : (
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={answerHref} className="btn btn-primary">Answer this challenge</Link>
            <Link href="/challenges" className="btn btn-secondary">See other challenges</Link>
          </div>
        )}
      </PageHead>

      <div className="container-page grid gap-10 py-10 md:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl">The problem</h2>
            <p className="mt-2">{c.problem}</p>
          </section>
          {c.success_measure && (
            <section>
              <h2 className="text-xl">What success looks like</h2>
              <p className="mt-2">{c.success_measure}</p>
            </section>
          )}
          <section>
            <h2 className="text-xl">What happens next</h2>
            <p className="mt-2">
              {isStaff
                ? "Approved staff ideas go to the department that owns the process and are tested at one branch first. Results are measured in hours and pula saved, and in faster turnaround."
                : "Approved ideas get a recommended next step, such as Mabogo Dinku, a CEDA loan, Training and Mentoring or an LEA referral. The committee confirms it. A next step is not a funding approval."}
            </p>
          </section>
          <section>
            <h2 className="text-xl">Who sees your idea</h2>
            <p className="mt-2">
              You get a timestamped receipt when you submit. Your idea is seen only by CEDA&apos;s Innovation Unit, the committee and the reviewers assigned to it, and reviewers don&apos;t see your name.{isStaff && " If it moves forward, the department that owns the process sees it too."} Other entrants and the public never see it.
            </p>
          </section>
        </div>

        <aside aria-label="Key facts" className="card self-start p-5">
          <dl className="space-y-4 text-[0.95rem]">
            <Fact label="Track">{TRACK_LABEL[c.track_key] ?? c.track_key}</Fact>
            {c.priority_link && <Fact label="Linked CEDA priority">{c.priority_link}</Fact>}
            <Fact label="Opened">{formatDate(c.opens_at)}</Fact>
            <Fact label={state === "closed" ? "Closed" : "Closes"}>
              {formatDate(c.closes_at, true)} Gaborone time
              {state !== "closed" && <span className="block text-sm text-muted">{daysLeft(c)} days left</span>}
            </Fact>
          </dl>
          {state !== "closed" && <Link href={answerHref} className="btn btn-primary mt-5 w-full">Answer this challenge</Link>}
        </aside>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}

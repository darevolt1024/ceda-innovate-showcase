import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, TRACK_LABEL } from "@/lib/format";
import { PageHead, SampleNote } from "@/features/public/page-head";

export const metadata = { title: "Awarded ideas" };

export default async function AwardsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("awards_wall");
  const awards = data ?? [];

  return (
    <>
      <PageHead
        title="Awarded ideas"
        intro="Ideas that delivered results and were recognised by CEDA. Each one is shown only with the innovator's permission."
      />
      <div className="container-page space-y-8 py-10">
        {error ? (
          <p className="notice notice-neg">We can&apos;t load the awards right now. Refresh the page in a minute.</p>
        ) : awards.length === 0 ? (
          <p>No awarded ideas have been published yet. <Link href="/challenges" className="underline">See open challenges</Link>.</p>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2">
            {awards.map((a) => (
              <li key={a.ref} className="card flex flex-col p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip chip-accent">Awarded</span>
                  <span className="chip">{TRACK_LABEL[a.track_key] ?? a.track_key}</span>
                </div>
                <h2 className="mt-3 text-xl">{a.title}</h2>
                <p className="mt-2">{a.summary}</p>
                <p className="mt-auto pt-4 text-sm text-muted">
                  <span className="mono">{a.ref}</span>
                  {a.awarded_at && <> &middot; Awarded {formatDate(a.awarded_at)}</>}
                </p>
              </li>
            ))}
          </ul>
        )}
        <SampleNote />
      </div>
    </>
  );
}

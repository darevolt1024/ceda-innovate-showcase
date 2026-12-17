import { createClient } from "@/lib/supabase/server";
import { PageHead } from "@/features/public/page-head";

export const metadata = { title: "Regulator contacts" };

type Regulator = { id: string; name: string; abbreviation: string | null; remit: string; phone: string | null; email: string | null; website: string | null };

export default async function RegulatorsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("regulators")
    .select("id,name,abbreviation,remit,phone,email,website")
    .order("position");
  const regulators = (data ?? []) as Regulator[];

  return (
    <>
      <PageHead
        title="Regulator contacts"
        intro="Depending on your idea, you may need a licence, a registration or approval from one of these authorities. CEDA does not act for them."
      >
        <p className="notice notice-info mt-6 max-w-2xl">Contact details are to be confirmed with CEDA before launch. Check each authority&apos;s own website for current details.</p>
      </PageHead>
      <div className="container-page py-10">
        {error && <p className="notice notice-neg">We can&apos;t load the list right now. Refresh the page in a minute.</p>}
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {regulators.map((r) => (
            <li key={r.id} className="card flex flex-col p-5">
              <h2 className="text-lg">
                {r.name}
                {r.abbreviation && <span className="text-muted"> ({r.abbreviation})</span>}
              </h2>
              <p className="mt-2 text-[0.95rem]">{r.remit}</p>
              <div className="mt-auto space-y-1 pt-4 text-sm">
                {r.phone && <p>Phone: <a href={`tel:${r.phone.replace(/\s/g, "")}`} className="underline">{r.phone}</a></p>}
                {r.email && <p>Email: <a href={`mailto:${r.email}`} className="underline">{r.email}</a></p>}
                {r.website && /^https?:\/\//.test(r.website) && (
                  <p>
                    <a href={r.website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-primary underline">
                      {r.website.replace(/^https?:\/\//, "")}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

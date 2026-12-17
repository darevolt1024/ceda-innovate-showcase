import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Markdown } from "@/features/public/markdown";
import { PageHead } from "@/features/public/page-head";

export const metadata = { title: "Support and response times" };

type Sla = { id: string; severity: string; example: string; first_response: string; resolution_target: string };

export default async function SupportPage() {
  const supabase = await createClient();
  const [{ data: page }, { data: slaRows, error }] = await Promise.all([
    supabase.from("cms_pages").select("body_md").eq("slug", "support").eq("published", true).maybeSingle(),
    supabase.from("support_sla").select("id,severity,example,first_response,resolution_target").order("position"),
  ]);
  const sla = (slaRows ?? []) as Sla[];

  return (
    <>
      <PageHead title="Support and response times" />
      <div className="container-page space-y-10 py-10">
        {page?.body_md && <Markdown source={page.body_md} className="max-w-2xl text-[1.05rem]" />}

        <section aria-labelledby="report-h" className="grid gap-5 md:grid-cols-2">
          <div className="card p-5">
            <h2 id="report-h" className="text-lg">How to report a problem</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[0.95rem]">
              <li>Open <strong>Chat with CEDA</strong> from the button on any page.</li>
              <li>Monday to Friday, 09:00 to 16:00 Gaborone time, an agent answers. You see your place in the queue.</li>
              <li>Outside those hours or on public holidays, leave a message. It is answered the next working day.</li>
              <li>Tell us what you were doing, what you expected and what happened. Include your idea reference if you have one.</li>
            </ol>
          </div>
          <div className="card p-5">
            <h2 className="text-lg">Faults are handled around the clock</h2>
            <p className="mt-3 text-[0.95rem]">
              If the portal is down or nobody can sign in, it is treated as critical at any hour, including weekends. Live chat keeps office hours; fault handling does not.
            </p>
            <p className="mt-3 text-sm"><Link href="/status" className="underline">Service status and hosting</Link></p>
          </div>
        </section>

        <section aria-labelledby="sla-h">
          <h2 id="sla-h" className="text-xl">Response times</h2>
          {error ? (
            <p className="notice notice-neg mt-3">We can&apos;t load the response times right now. Refresh the page in a minute.</p>
          ) : (
            <div className="card mt-4 overflow-x-auto">
              <table className="table min-w-[36rem]">
                <caption className="sr-only">Support response and resolution targets by severity</caption>
                <thead>
                  <tr><th scope="col">Severity</th><th scope="col">Example</th><th scope="col">First response</th><th scope="col">Resolution target</th></tr>
                </thead>
                <tbody>
                  {sla.map((s) => (
                    <tr key={s.id}>
                      <th scope="row" className="!text-text !text-[0.925rem]">{s.severity}</th>
                      <td>{s.example}</td>
                      <td>{s.first_response}</td>
                      <td>{s.resolution_target}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-sm text-muted">Working hours are Monday to Friday, 09:00 to 16:00 Gaborone time, except public holidays.</p>
        </section>
      </div>
    </>
  );
}

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Markdown } from "@/features/public/markdown";
import { PageHead } from "@/features/public/page-head";

export const metadata = { title: "Questions and answers" };

type Faq = { id: string; category: string; question: string; answer_md: string; position: number };

export default async function FaqPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("faqs")
    .select("id,category,question,answer_md,position")
    .eq("published", true) // RLS shows drafts to admins; the public page never does
    .order("position");
  const faqs = (data ?? []) as Faq[];

  // Group by category, keeping the order the categories first appear in.
  const groups: { category: string; items: Faq[] }[] = [];
  for (const f of faqs) {
    let g = groups.find((x) => x.category === f.category);
    if (!g) {
      g = { category: f.category, items: [] };
      groups.push(g);
    }
    g.items.push(f);
  }

  return (
    <>
      <PageHead title="Questions and answers" intro="Answers to what people ask most about submitting an idea to CEDA." />
      <div className="container-page grid gap-10 py-10 md:grid-cols-[1.7fr_1fr]">
        <div className="space-y-10">
          {error && <p className="notice notice-neg">We can&apos;t load the answers right now. Refresh the page in a minute.</p>}
          {!error && groups.length === 0 && <p>There are no published answers yet. <Link href="/support" className="underline">Contact support</Link>.</p>}
          {groups.map((g) => (
            <section key={g.category} aria-labelledby={`cat-${g.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
              <h2 id={`cat-${g.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="text-xl">{g.category}</h2>
              <div className="mt-3 divide-y divide-rule border-y border-border">
                {g.items.map((f) => (
                  <details key={f.id} className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold">
                      {f.question}
                      <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <div className="pb-4">
                      <Markdown source={f.answer_md} />
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="card self-start p-5">
          <h2 className="text-lg">Still need help?</h2>
          <p className="mt-2 text-[0.95rem]">
            Chat with CEDA from the button on any page, Monday to Friday, 09:00 to 16:00 Gaborone time. Outside those hours, leave a message and we reply the next working day.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/support" className="underline">Support and response times</Link></li>
            <li><Link href="/regulators" className="underline">Regulator contacts</Link></li>
            <li><Link href="/receipt" className="underline">Check a receipt</Link></li>
          </ul>
        </aside>
      </div>
    </>
  );
}

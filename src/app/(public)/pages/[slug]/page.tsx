import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { Markdown } from "@/features/public/markdown";
import { PageHead } from "@/features/public/page-head";

async function getPage(slug: string) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const supabase = await createClient();
  // Filter on published as well: RLS lets admins read drafts, but this public page never shows them.
  const { data } = await supabase
    .from("cms_pages")
    .select("slug,title,body_md,updated_at")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params;
  const page = await getPage(slug);
  return { title: page ? page.title : "Page not found" };
}

export default async function CmsPage({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params;
  const page = await getPage(slug);
  if (!page) notFound();

  return (
    <>
      <PageHead title={page.title} />
      <div className="container-page py-10">
        <Markdown source={page.body_md} className="max-w-2xl text-[1.05rem]" />
        <p className="mt-10 text-sm text-muted">Last updated {formatDate(page.updated_at)}.</p>
      </div>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, TRACK_LABEL } from "@/lib/format";
import { PrintButton } from "@/features/idea-detail/forms";
import { PrintStyles } from "@/features/idea-detail/print-styles";

export const metadata = { title: "Your receipt" };

/** What each key in the hashed payload means, in plain words. */
const PAYLOAD_LABEL: Record<string, string> = {
  idea_ref: "Idea reference",
  version: "Version number",
  track: "Track",
  challenge_id: "Challenge (if any)",
  title: "Title",
  summary: "Summary",
  answers: "Every answer in your form",
  facts: "Business facts (stage, ownership, funding)",
  owner_id: "Your account ID",
  attachments_sha256: "Fingerprint of each attachment",
  issued_at: "Issue time",
};

/** Split a 64-character hash into 8 groups of 8 so it can be read aloud and compared. */
function groupHash(h: string): string[] {
  return h.match(/.{1,8}/g) ?? [h];
}

export default async function ReceiptPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const { r } = await searchParams;
  await requireUser(`/portal/ideas/${id}/receipt`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: idea } = await supabase.from("ideas").select("id, ref, title, track_key").eq("id", id).maybeSingle();
  if (!idea) notFound();

  // A specific receipt (?r=RCPT-...) or the latest one for this idea.
  let query = supabase.from("idea_receipts").select("id, version_no, sha256, issued_at, canonical_payload").eq("idea_id", id);
  query = typeof r === "string" ? query.eq("id", r) : query.order("version_no", { ascending: false }).limit(1);
  const { data: rows } = await query;
  const receipt = rows?.[0];
  if (!receipt) notFound();

  const payloadKeys = receipt.canonical_payload && typeof receipt.canonical_payload === "object" && !Array.isArray(receipt.canonical_payload)
    ? Object.keys(receipt.canonical_payload) : [];
  // Known keys in a readable order first, then anything new.
  const payload = [
    ...Object.keys(PAYLOAD_LABEL).filter((k) => payloadKeys.includes(k)),
    ...payloadKeys.filter((k) => !(k in PAYLOAD_LABEL)),
  ];

  return (
    <div className="container-page py-8 sm:py-10">
      <PrintStyles />
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/portal/ideas/${id}`} className="text-sm underline">Back to {idea.ref}</Link>
        <PrintButton label="Print receipt" />
      </div>

      <article className="print-area card mt-4 max-w-3xl overflow-hidden" aria-labelledby="receipt-h">
        <div className="brand-band h-1.5" aria-hidden="true" />
        <div className="grid gap-5 p-5 sm:p-6">
          <div>
            <h1 id="receipt-h" className="text-2xl">{receipt.version_no > 1 ? `Version ${receipt.version_no} receipt` : "Idea receipt"}</h1>
            <p className="mt-1 text-muted">Keep this. It proves what you sent and when.</p>
          </div>

          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[max-content_minmax(0,1fr)]">
            <dt className="text-muted">Receipt ID</dt><dd className="mono">{receipt.id}</dd>
            <dt className="text-muted">Idea reference</dt><dd className="mono">{idea.ref}</dd>
            <dt className="text-muted">Idea</dt><dd className="break-words">{idea.title}</dd>
            <dt className="text-muted">Track</dt><dd>{TRACK_LABEL[idea.track_key] ?? idea.track_key}</dd>
            <dt className="text-muted">Version</dt><dd>{receipt.version_no}</dd>
            <dt className="text-muted">Issued</dt><dd>{formatDate(receipt.issued_at, true)} (Gaborone time)</dd>
            <dt className="text-muted">SHA-256 fingerprint</dt>
            <dd>
              <code className="mono flex flex-wrap gap-x-2 gap-y-1 text-sm" aria-label={`SHA-256 ${receipt.sha256}`}>
                {groupHash(receipt.sha256).map((g, i) => <span key={i}>{g}</span>)}
              </code>
            </dd>
          </dl>

          <div>
            <h2 className="text-lg">What was fingerprinted</h2>
            <p className="mt-1 text-sm">The portal took exactly these parts of your idea, at the moment it was submitted, and calculated the fingerprint from them. Change a single character and the fingerprint changes.</p>
            <ul className="mt-2 grid list-disc gap-1 pl-5 text-sm sm:grid-cols-2">
              {payload.map((k) => <li key={k}>{PAYLOAD_LABEL[k] ?? k}</li>)}
            </ul>
          </div>

          <div className="notice notice-info text-sm">
            <p>This receipt proves what the CEDA Innovate portal held, and when. It is not a patent or a legal registration of your idea.</p>
          </div>

          <p className="text-sm">
            Check this receipt at <Link href={`/receipt?id=${encodeURIComponent(receipt.id)}`} className="underline">/receipt</Link> using the receipt ID and fingerprint above.
          </p>
        </div>
      </article>
    </div>
  );
}

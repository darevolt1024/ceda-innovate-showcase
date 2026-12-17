import Link from "next/link";
import { PageHead } from "@/features/public/page-head";
import { ReceiptForm } from "@/features/public/receipt-form";

export const metadata = { title: "Check a receipt" };

export default function ReceiptPage() {
  return (
    <>
      <PageHead
        title="Check a receipt"
        intro="Every idea submitted to CEDA Innovate gets a receipt. Enter its ID to check that it is genuine and that the submission has not changed."
      />
      <div className="container-page grid gap-10 py-10 md:grid-cols-[1.4fr_1fr]">
        <ReceiptForm />

        <aside className="space-y-5">
          <div className="card p-5">
            <h2 className="text-lg">What a receipt proves</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[0.95rem]">
              <li>When the idea was submitted to CEDA Innovate, to the minute.</li>
              <li>Exactly what was submitted: the SHA-256 fingerprint changes if a single character changes.</li>
              <li>Which version it was, if the idea was resubmitted after feedback.</li>
            </ul>
          </div>
          <div className="card p-5">
            <h2 className="text-lg">What it does not prove</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[0.95rem]">
              <li>It is not a patent, and it does not register any intellectual property.</li>
              <li>It does not show who first had the idea outside this portal.</li>
              <li>It is not a funding approval or an offer from CEDA.</li>
            </ul>
            <p className="mt-3 text-sm">
              To register a patent, trade mark or design in Botswana, contact the Companies and Intellectual Property Authority (CIPA). <Link href="/regulators" className="underline">Regulator contacts</Link>
            </p>
          </div>
          <p className="text-sm text-muted">Checking a receipt shows only its reference, version and time. It never shows the idea itself.</p>
        </aside>
      </div>
    </>
  );
}

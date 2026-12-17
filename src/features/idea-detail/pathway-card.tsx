import { formatDate, formatPula } from "@/lib/format";
import { HandedOffButton, PrintButton } from "./forms";

/** Shape returned by the my_pathway() database function (confirmed fields only). */
export type MyPathway = {
  route: string | null;
  added: { key: string; label: string }[] | null;
  handoff_status: "not_started" | "summary_ready" | "handed_off" | "acknowledged";
  handoff_payload: HandoffPayload | null;
  pilot_branch: string | null;
  pilot_start: string | null;
};

type HandoffPayload = {
  schema?: string;
  idea_ref?: string;
  receipt?: string | null;
  title?: string;
  business_stage?: string | null;
  citizen_ownership_pct?: number | null;
  funding_needed_bwp?: number | null;
  route?: { label?: string; added?: { label: string }[] | null };
  note?: string;
};

const BUSINESS_STAGE: Record<string, string> = { idea: "Idea", startup: "Start-up", existing: "Existing business" };

export function routeSentence(p: MyPathway): string {
  const added = (p.added ?? []).map((a) => a.label);
  return added.length ? `${p.route} with ${added.join(" and ")}` : `${p.route ?? ""}`;
}

export function PathwayCard({ ideaId, track, pathway }: { ideaId: string; track: string; pathway: MyPathway }) {
  const payload = pathway.handoff_payload;
  return (
    <section className="card p-5" aria-labelledby="pathway-h">
      <h2 id="pathway-h" className="text-xl">Your next step</h2>
      <p className="mt-2 text-lg font-semibold">{routeSentence(pathway)}</p>
      <p className="mt-1 text-sm text-muted">Final eligibility is decided through CEDA&apos;s normal application process.</p>

      {track === "staff" && (
        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
          <dt className="text-muted">Pilot branch</dt>
          <dd>{pathway.pilot_branch ? `${pathway.pilot_branch} (sample branch, to be confirmed with CEDA)` : "The process owner will choose a branch soon."}</dd>
          <dt className="text-muted">Pilot start</dt>
          <dd>{pathway.pilot_start ? formatDate(pathway.pilot_start) : "Not set yet"}</dd>
        </dl>
      )}

      {track === "citizen" && payload && (
        <div className="mt-5 rounded-[var(--radius-card)] border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg">Continue at online.ceda.co.bw</h3>
            <span className="chip chip-info">Integration-ready for online.ceda.co.bw</span>
          </div>
          <p className="mt-2 text-sm">
            CEDA takes applications on its online service platform. This summary is built in the shape an application needs.
            Download or print it, and use it when you apply.
          </p>

          <div id="handoff-summary" className="print-area mt-4">
            <h4 className="hidden print:block text-lg">CEDA Innovate: application summary</h4>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
              <dt className="text-muted">Idea</dt><dd>{payload.title}</dd>
              <dt className="text-muted">Reference</dt><dd className="mono">{payload.idea_ref}</dd>
              {payload.receipt && (<><dt className="text-muted">Receipt</dt><dd className="mono">{payload.receipt}</dd></>)}
              {payload.business_stage && (<><dt className="text-muted">Business stage</dt><dd>{BUSINESS_STAGE[payload.business_stage] ?? payload.business_stage}</dd></>)}
              {payload.citizen_ownership_pct != null && (<><dt className="text-muted">Citizen ownership</dt><dd>{payload.citizen_ownership_pct}%</dd></>)}
              {payload.funding_needed_bwp != null && (<><dt className="text-muted">Funding needed</dt><dd>{formatPula(payload.funding_needed_bwp)}</dd></>)}
              <dt className="text-muted">Next step</dt><dd>{routeSentence(pathway)}</dd>
            </dl>
            <p className="mt-2 text-sm text-muted">{payload.note ?? "Next step only. Final eligibility is decided through CEDA's normal application process."}</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 print:hidden">
            <a href={`/api/handoff/${ideaId}`} className="btn btn-secondary" download>Download summary (JSON)</a>
            <PrintButton label="Print summary" />
          </div>

          <div className="mt-4 print:hidden">
            {pathway.handoff_status === "summary_ready" && <HandedOffButton ideaId={ideaId} />}
            {pathway.handoff_status === "handed_off" && <p className="notice notice-info text-sm">You told us you applied at online.ceda.co.bw. CEDA staff will record it when they pick it up.</p>}
            {pathway.handoff_status === "acknowledged" && <p className="notice notice-pos text-sm">CEDA has recorded your application.</p>}
          </div>
        </div>
      )}
    </section>
  );
}

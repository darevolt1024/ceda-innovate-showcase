import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { StageChip } from "@/components/ui/stage-chip";
import { IdeaRead } from "@/features/evaluation/idea-read";
import { ScorecardTable } from "@/features/evaluation/scorecard";
import { SimilarIdeas } from "@/features/evaluation/similar-ideas";
import { BriefPanel } from "@/features/evaluation/brief-panel";
import { DecisionForm, type DeclineReason } from "@/features/evaluation/decision-form";
import { PathwayForm, type RouteOption } from "@/features/evaluation/pathway-form";
import { Thread } from "@/features/evaluation/thread";
import { loadIdeaForStaff, loadScorecard, loadSimilar } from "@/features/evaluation/load";

export const metadata: Metadata = { title: "Committee decision" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OUTCOME_TEXT: Record<string, string> = { approve: "Approved", decline: "Declined", more_info: "More information requested" };
// Routes that are not products but can be a pathway (from the seeded pathway rules).
const NON_PRODUCT_ROUTES = ["process_pilot", "no_finance", "officer_review"];

export default async function CommitteeIdea(props: PageProps<"/staff/committee/[id]">) {
  const { id } = await props.params;
  const path = `/staff/committee/${id}`;
  await requireRole(["committee"], path);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();

  const loaded = await loadIdeaForStaff(supabase, id);
  if (!loaded) notFound();
  const { idea } = loaded;

  const [card, similar, { data: reasons }, { data: decisions }, { data: pathway }, { data: products }, { data: rules }, { data: messages }] = await Promise.all([
    loadScorecard(supabase, id),
    loadSimilar(supabase, id),
    supabase.from("decline_reasons").select("code, label, suggested_next_step, needs_public_source").eq("active", true).order("label"),
    supabase.from("decisions").select("id, outcome, rationale, suggested_next_step, created_at").eq("idea_id", id).order("created_at", { ascending: false }),
    supabase.from("pathways").select("*").eq("idea_id", id).maybeSingle(),
    supabase.from("ceda_products").select("key, name, description").order("name"),
    supabase.from("pathway_rules").select("route_key, route_label").in("route_key", NON_PRODUCT_ROUTES),
    supabase.from("idea_messages").select("id, from_ceda, kind, body, created_at").eq("idea_id", id).order("created_at"),
  ]);

  const routes: RouteOption[] = [
    ...NON_PRODUCT_ROUTES.map((k) => ({ key: k, label: rules?.find((r) => r.route_key === k)?.route_label ?? k })),
    ...(products ?? []).map((p) => ({ key: p.key, label: p.name, description: p.description })),
  ];
  const recAdded = (pathway?.recommended_added ?? []) as { key: string; label: string }[];
  // An admin may have added a rule whose route is not in the lists above: keep it selectable.
  if (pathway && !routes.some((r) => r.key === pathway.recommended_route)) routes.unshift({ key: pathway.recommended_route, label: pathway.recommended_label });
  for (const a of recAdded) if (!routes.some((r) => r.key === a.key)) routes.push({ key: a.key, label: a.label });
  const confirmedAdded = (pathway?.confirmed_added ?? []) as { key: string; label: string }[];
  const explanations = (pathway?.explanations ?? []) as { route: string; because: string }[];
  const latest = decisions?.[0];

  return (
    <>
      <StaffNav current="/staff/committee" />
      <div className="container-page py-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl">
            <span className="mono">{idea.ref}</span>
          </h1>
          <div className="flex items-center gap-3">
            <StageChip stage={idea.stage_key} />
            <Link href="/staff/committee" className="text-sm">All committee ideas</Link>
          </div>
        </div>
        {loaded.version && <p className="mt-1 text-lg font-semibold">{loaded.version.title}</p>}

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <section className="card p-5" aria-labelledby="scores-h">
              <h2 id="scores-h" className="text-lg">Scores</h2>
              <p className="mb-3 mt-1 text-sm text-muted">Evaluators scored independently, each after declaring no conflict.</p>
              {card ? <ScorecardTable card={card} showNames /> : <p className="text-muted">Scores could not be loaded.</p>}
            </section>

            <details className="card mt-6 p-5">
              <summary className="cursor-pointer text-lg font-semibold">Read the idea (version {loaded.versionNo})</summary>
              <div className="mt-4">
                {loaded.version ? (
                  <IdeaRead version={loaded.version} versionNo={loaded.versionNo} fields={loaded.fields} attachments={loaded.attachments} context={loaded.context} />
                ) : (
                  <p className="text-muted">The submitted version could not be loaded.</p>
                )}
                <BriefPanel ideaId={id} hasInstructionText={false} />
                <SimilarIdeas rows={similar} />
              </div>
            </details>
          </div>

          <div className="min-w-0">
            <section className="card p-5" aria-labelledby="decide-h">
              <h2 id="decide-h" className="text-lg">Decision</h2>
              {idea.stage_key === "adjudication" ? (
                <div className="mt-3">
                  <DecisionForm ideaId={id} reasons={(reasons ?? []) as DeclineReason[]} loopsLeft={2 - idea.info_loops} />
                </div>
              ) : latest ? (
                <div className="mt-3 grid gap-2">
                  <p><b>{OUTCOME_TEXT[latest.outcome] ?? latest.outcome}</b> on {formatDate(latest.created_at)}.</p>
                  <p className="whitespace-pre-line text-sm">{latest.rationale}</p>
                  {latest.suggested_next_step && <p className="text-sm text-muted">Suggested next step: {latest.suggested_next_step}</p>}
                </div>
              ) : (
                <p className="mt-3 text-muted">This idea is not at the committee stage yet.</p>
              )}
            </section>

            {pathway && (
              <section className="card mt-6 p-5" aria-labelledby="path-h">
                <h2 id="path-h" className="text-lg">CEDA next step</h2>
                <div className="mt-3 rounded-[6px] bg-raised p-3 text-sm">
                  <span className="text-muted">The rules recommend</span>
                  <b className="block text-base">
                    {pathway.recommended_label}
                    {recAdded.length > 0 && `, with ${recAdded.map((a) => a.label).join(" and ")}`}
                  </b>
                  <h3 className="mt-3 text-sm font-semibold">Rule that fired</h3>
                  <ul className="mt-1 grid gap-1">
                    {explanations.map((e, i) => (
                      <li key={i}><span className="font-semibold">{e.route}:</span> {e.because}</li>
                    ))}
                  </ul>
                </div>

                {pathway.confirmed_at ? (
                  <div className="mt-4 grid gap-2 text-sm">
                    <p className="notice notice-pos">
                      Confirmed on {formatDate(pathway.confirmed_at)}: <b>{pathway.confirmed_label}</b>
                      {confirmedAdded.length > 0 && `, with ${confirmedAdded.map((a) => a.label).join(" and ")}`}.
                    </p>
                    {pathway.override_reason && <p><span className="text-muted">Reason for changing the recommendation:</span> {pathway.override_reason}</p>}
                    <p className="text-muted">This is a next step, never a loan approval. Final eligibility is decided through CEDA&apos;s normal application process.</p>
                  </div>
                ) : (
                  <div className="mt-4">
                    <PathwayForm
                      ideaId={id}
                      recommended={pathway.recommended_route}
                      recommendedAdded={recAdded.map((a) => a.key)}
                      routes={routes}
                    />
                  </div>
                )}
              </section>
            )}
          </div>
        </div>

        <Thread ideaId={id} messages={messages ?? []} back={path} />
      </div>
    </>
  );
}

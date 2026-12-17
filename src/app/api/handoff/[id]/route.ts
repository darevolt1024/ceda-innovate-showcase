import { createClient } from "@/lib/supabase/server";

/**
 * Download the hand-off summary for a citizen idea as JSON.
 * Uses the user's own client: my_pathway() only returns rows the caller owns,
 * so anyone else gets a 404.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Not found", { status: 404 });

  const { data } = await supabase.rpc("my_pathway", { p_idea: id });
  const payload = (data as { handoff_payload?: { idea_ref?: string } | null } | null)?.handoff_payload;
  if (!payload) return new Response("Not found", { status: 404 });

  const name = `${payload.idea_ref ?? "ceda-innovate"}-summary.json`.replace(/[^A-Za-z0-9._-]/g, "_");
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}

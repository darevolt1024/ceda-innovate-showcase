import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StaffNav } from "@/features/evaluation/staff-nav";
import { AgentConsole } from "@/features/chat/agent-console";

export const metadata: Metadata = { title: "Chat console" };

/** Online only counts if the heartbeat is recent (same 2-minute rule as chat_status). */
function seenRecently(iso: string | null): boolean {
  return !!iso && Date.now() - new Date(iso).getTime() < 120_000;
}

export default async function ChatConsolePage() {
  const session = await requireRole(["chat_agent"], "/staff/chat");
  const supabase = await createClient();
  const { data: agent } = await supabase
    .from("chat_agents")
    .select("is_online, max_concurrent, last_seen_at")
    .eq("user_id", session.userId)
    .maybeSingle();
  const recentlySeen = seenRecently(agent?.last_seen_at ?? null);

  return (
    <>
      <StaffNav current="/staff/chat" />
      <div className="container-page py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl">Chat console</h1>
            <p className="mt-1 text-muted">Open 09:00 to 16:00, Monday to Friday. You can take up to {agent?.max_concurrent ?? 3} chats at once.</p>
          </div>
          <Link href="/staff/chat/analytics" className="btn btn-secondary btn-sm">Chat analytics</Link>
        </div>
        <AgentConsole userId={session.userId} initialOnline={!!agent?.is_online && recentlySeen} maxConcurrent={agent?.max_concurrent ?? 3} />
      </div>
    </>
  );
}

"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatTime } from "@/lib/format";
import { MessageList } from "./message-list";
import { useMessages } from "./use-messages";

/**
 * The chat agent console (/staff/chat). Agents go online (heartbeat every 30 s), take chats
 * from the queue (rpc accept_conversation enforces the limit of 3), reply live and end chats,
 * and resolve "leave a message" tickets. Agents never see idea content: chat is its own table.
 */

type Conv = {
  id: string;
  visitor_name: string | null;
  topic: string;
  status: "queued" | "active" | "closed" | "ticket";
  agent_id: string | null;
  opened_at: string;
  accepted_at: string | null;
  ticket_email: string | null;
  ticket_message: string | null;
};

const TOPIC_LABEL: Record<string, string> = {
  general: "General question",
  submission: "Submitting an idea",
  evaluation: "How ideas are evaluated",
  technical: "Technical problem",
};

const CANNED = ["Thanks, one moment while I check.", "You can add documents until you submit.", "Cooperatives can enter as a team."];

function waited(fromIso: string, now: number): string {
  const mins = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 60_000));
  if (mins < 1) return "under a minute";
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} h ${mins % 60} min`;
}

const visitorLabel = (c: Conv) => c.visitor_name?.trim() || "Visitor";

export function AgentConsole({ userId, initialOnline, maxConcurrent }: { userId: string; initialOnline: boolean; maxConcurrent: number }) {
  const [online, setOnline] = useState(initialOnline);
  const [convs, setConvs] = useState<Conv[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(
    () =>
      createClient()
        .from("conversations")
        .select("id, visitor_name, topic, status, agent_id, opened_at, accepted_at, ticket_email, ticket_message")
        .in("status", ["queued", "active", "ticket"])
        .order("opened_at")
        .then(({ data, error: loadError }) => {
          if (loadError) setError("We couldn't load the chats. Refresh the page to try again.");
          setConvs((data ?? []) as Conv[]);
          setLoaded(true);
        }),
    [],
  );

  // First load, then live updates whenever any conversation changes.
  useEffect(() => {
    load();
    const supabase = createClient();
    const channel = supabase
      .channel("agent-console-conversations")
      .on("postgres_changes", { event: "*", schema: "ceda", table: "conversations" }, () => load())
      .subscribe();
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(tick);
    };
  }, [load]);

  // Heartbeat: chat_status counts an agent as online only if seen in the last 2 minutes.
  useEffect(() => {
    if (!online) return;
    const supabase = createClient();
    const beat = () => supabase.rpc("agent_heartbeat", { p_online: true });
    beat();
    const timer = setInterval(beat, 30_000);
    return () => clearInterval(timer);
  }, [online]);

  async function toggleOnline() {
    const next = !online;
    const { error: beatError } = await createClient().rpc("agent_heartbeat", { p_online: next });
    if (beatError) {
      setError(beatError.message);
      return;
    }
    setError("");
    setOnline(next);
  }

  async function accept(id: string) {
    setError("");
    const { error: acceptError } = await createClient().rpc("accept_conversation", { p_conversation: id });
    if (acceptError) {
      setError(acceptError.message);
      return;
    }
    await load();
    setSelected(id);
  }

  async function resolve(id: string) {
    setError("");
    const { error: resolveError } = await createClient().rpc("resolve_ticket", { p_conversation: id });
    if (resolveError) setError(resolveError.message);
    await load();
  }

  const queue = convs.filter((c) => c.status === "queued");
  const mine = convs.filter((c) => c.status === "active" && c.agent_id === userId);
  const tickets = convs.filter((c) => c.status === "ticket");
  const current = mine.find((c) => c.id === selected) ?? mine[0] ?? null;
  const atLimit = mine.length >= maxConcurrent;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold" aria-live="polite">
          You are handling {mine.length} of {maxConcurrent}
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={online}
          onClick={toggleOnline}
          className={`btn ${online ? "btn-primary" : "btn-secondary"}`}
        >
          <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${online ? "bg-positive" : "bg-faint"}`} />
          {online ? "You're online" : "You're offline: go online"}
        </button>
      </div>

      {error && <p className="notice notice-neg" role="alert">{error}</p>}
      {!online && <p className="notice notice-info">Go online so visitors see that a consultant is available. You can still take chats from the queue.</p>}

      <div className="card grid min-h-[520px] overflow-hidden md:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_240px]">
        {/* Queue and active chats */}
        <div className="max-h-[280px] overflow-y-auto border-b border-rule md:max-h-none md:border-r md:border-b-0">
          <h2 className="px-4 pt-4 pb-2 text-[0.8rem] font-semibold text-muted">Your chats ({mine.length} of {maxConcurrent})</h2>
          {mine.length === 0 && <p className="px-4 pb-3 text-[0.9rem] text-muted">Accept a chat from the queue to start.</p>}
          <ul>
            {mine.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelected(c.id)}
                  aria-current={current?.id === c.id ? "true" : undefined}
                  className="grid min-h-11 w-full gap-0.5 border-l-[3px] border-transparent px-4 py-2.5 text-left hover:bg-raised aria-[current=true]:border-primary aria-[current=true]:bg-raised"
                >
                  <span className="font-semibold">{visitorLabel(c)}</span>
                  <span className="text-[0.8rem] text-muted">{TOPIC_LABEL[c.topic] ?? c.topic}</span>
                  {c.accepted_at && <span className="text-[0.8rem] text-muted">Chatting for {waited(c.accepted_at, now)}</span>}
                </button>
              </li>
            ))}
          </ul>

          <h2 className="px-4 pt-4 pb-2 text-[0.8rem] font-semibold text-muted">In the queue ({queue.length})</h2>
          {loaded && queue.length === 0 && <p className="px-4 pb-4 text-[0.9rem] text-muted">Nobody is waiting.</p>}
          <ul>
            {queue.map((c, i) => (
              <li key={c.id} className="grid gap-1 border-t border-rule px-4 py-2.5">
                <span className="font-semibold">{visitorLabel(c)}</span>
                <span className="text-[0.8rem] text-muted">
                  {TOPIC_LABEL[c.topic] ?? c.topic} · waiting {waited(c.opened_at, now)} · number {i + 1}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm min-h-11 justify-self-start"
                  onClick={() => accept(c.id)}
                  aria-disabled={atLimit || undefined}
                  title={atLimit ? `You are at your limit of ${maxConcurrent} chats` : undefined}
                >
                  Accept
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* The selected conversation */}
        {current ? (
          <ConversationPanel key={current.id} conv={current} userId={userId} onEnded={load} />
        ) : (
          <div className="flex items-center justify-center p-6 text-center text-muted">
            {loaded ? "No chat selected. Accept one from the queue." : "Loading chats"}
          </div>
        )}

        {/* Context */}
        <aside className="hidden content-start gap-4 border-l border-rule p-4 text-[0.875rem] xl:grid">
          <div>
            <h2 className="text-[0.9rem]">What you can see</h2>
            <p className="mt-1 text-muted">Chat agents can&apos;t see idea content or scores. Ask the person if you need details.</p>
          </div>
          <div>
            <h2 className="text-[0.9rem]">Hours</h2>
            <p className="mt-1 text-muted">Monday to Friday, 09:00 to 16:00 Gaborone time, except public holidays.</p>
          </div>
        </aside>
      </div>

      {/* Tickets */}
      <section aria-labelledby="tickets-h" className="card p-5">
        <h2 id="tickets-h" className="text-lg">Messages left for us ({tickets.length})</h2>
        <p className="mt-1 text-[0.9rem] text-muted">Reply by email from the CEDA mailbox, then mark the message resolved.</p>
        {tickets.length === 0 ? (
          <p className="mt-4 text-muted">No messages are waiting.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {tickets.map((t) => (
              <li key={t.id} className="grid gap-2 rounded-[6px] border border-border p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <a href={`mailto:${t.ticket_email}`} className="font-semibold">{t.ticket_email}</a>
                  <span className="text-[0.8rem] text-muted">{formatDate(t.opened_at, true)}</span>
                </div>
                <p className="whitespace-pre-wrap break-words">{t.ticket_message}</p>
                <button type="button" className="btn btn-secondary btn-sm min-h-11 justify-self-start" onClick={() => resolve(t.id)}>
                  Mark resolved
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ConversationPanel({ conv, userId, onEnded }: { conv: Conv; userId: string; onEnded: () => void }) {
  const { messages, addLocal } = useMessages(conv.id);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError("");
    const { data, error: sendError } = await createClient()
      .from("chat_messages")
      .insert({ conversation_id: conv.id, sender_id: userId, sender_kind: "agent", body })
      .select("id, conversation_id, sender_kind, body, created_at")
      .single();
    if (sendError || !data) {
      setError("Your reply didn't send. Try again.");
      return;
    }
    setText("");
    addLocal(data as Parameters<typeof addLocal>[0]);
  }

  async function endChat() {
    const { error: endError } = await createClient()
      .from("conversations")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", conv.id);
    if (endError) {
      setError("We couldn't end the chat. Try again.");
      return;
    }
    onEnded();
  }

  return (
    <div className="flex min-h-[420px] min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2">
        <div>
          <h2 className="text-[0.95rem]">{visitorLabel(conv)}</h2>
          <p className="text-[0.8rem] text-muted">
            {TOPIC_LABEL[conv.topic] ?? conv.topic} · opened {formatTime(conv.opened_at)}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm min-h-11" onClick={endChat}>End chat</button>
      </div>
      <MessageList messages={messages} viewer="agent" label={`Conversation with ${visitorLabel(conv)}`} />
      <form onSubmit={send} className="grid gap-2 border-t border-rule p-3">
        <div className="flex flex-wrap gap-1.5">
          {CANNED.map((c) => (
            <button key={c} type="button" className="btn btn-secondary btn-sm" onClick={() => setText(c)}>
              {c}
            </button>
          ))}
        </div>
        <p className="field-error mt-0" role="alert">{error}</p>
        <div className="flex gap-2">
          <label htmlFor={`reply-${conv.id}`} className="sr-only">Reply</label>
          <input
            id={`reply-${conv.id}`}
            className="input min-h-11"
            value={text}
            maxLength={4000}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a reply"
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary min-h-11" disabled={!text.trim()}>Send</button>
        </div>
      </form>
    </div>
  );
}

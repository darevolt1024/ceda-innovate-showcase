"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Assistant } from "./assistant";
import { MessageList } from "./message-list";
import { useMessages } from "./use-messages";

/**
 * "Chat with CEDA": the public live-chat widget, mounted once in the root layout.
 *
 * On open it asks the database (rpc chat_status) whether chat is open:
 * - open, consultants free  -> name + topic, then the queue and the live conversation
 * - open, all busy          -> wait in the queue anyway, or leave a message / ask the assistant
 * - closed                  -> why (after hours, weekend, public holiday), the hours,
 *                              the after-hours assistant and "Leave a message"
 * Visitors who are not signed in get an anonymous Supabase session, so RLS still applies.
 */

type ChatStatus = {
  open: boolean;
  reason: "open" | "after_hours" | "non_working_day" | "holiday";
  holiday: string | null;
  busy: boolean;
  queue_length: number;
  hours: string;
};
type Conversation = { id: string; status: "queued" | "active" | "closed" | "ticket" };
type View = "loading" | "error" | "start" | "busy" | "closed" | "chat" | "ended" | "message" | "message_sent";

const TOPICS = [
  { value: "general", label: "A general question" },
  { value: "submission", label: "Submitting an idea" },
  { value: "evaluation", label: "How ideas are evaluated" },
  { value: "technical", label: "A technical problem" },
];

function closedText(s: ChatStatus): string {
  if (s.reason === "holiday") return `We're closed today for ${s.holiday ?? "a public holiday"}.`;
  if (s.reason === "non_working_day") return "It's the weekend, so our consultants are away.";
  return "Our consultants have finished for the day.";
}

/** Signs a visitor in anonymously if they have no session yet. Returns the user id. */
async function ensureSession(): Promise<string | null> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) return user.id;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) return null;
  return data.user.id;
}

export function ChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("loading");
  const [status, setStatus] = useState<ChatStatus | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [error, setError] = useState("");
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  async function load() {
    setView("loading");
    setError("");
    const supabase = createClient();
    const { data, error: statusError } = await supabase.rpc("chat_status");
    if (statusError || !data) {
      setError("We couldn't check whether chat is open. Try again in a moment.");
      setView("error");
      return;
    }
    const s = data as unknown as ChatStatus;
    setStatus(s);

    // Pick up a conversation that is still going (for example after a page change).
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: existing } = await supabase
        .from("conversations")
        .select("id, status")
        .eq("visitor_id", user.id)
        .in("status", ["queued", "active"])
        .order("opened_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existing) {
        setConversation(existing as Conversation);
        setView("chat");
        return;
      }
    }
    setView(!s.open ? "closed" : s.busy ? "busy" : "start");
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && (view === "loading" || view === "error" || view === "message_sent" || view === "ended")) load();
  }

  function close() {
    setOpen(false);
    launcherRef.current?.focus();
  }

  // Escape closes the panel; opening it moves focus inside.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    panelRef.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-close])")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, view]);

  // Staff pages have their own console; the widget would only get in the way there.
  if (pathname?.startsWith("/staff")) return null;

  const dotOn = status ? status.open && !status.busy : null;

  return (
    <>
      {/* Keeps the last bit of every page clear of the round launcher on phones. */}
      <div aria-hidden="true" className="h-20 sm:hidden" />

      <button
        ref={launcherRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="chat-panel"
        className="fixed right-4 bottom-4 z-50 flex h-[52px] w-[52px] items-center justify-center gap-2.5 rounded-full bg-ink font-semibold text-on-ink shadow-lg transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-5 sm:bottom-5 sm:w-auto sm:px-5 sm:pl-4"
      >
        {dotOn !== null && (
          <span
            aria-hidden="true"
            className={`absolute top-2.5 right-2.5 h-2 w-2 rounded-full sm:static ${dotOn ? "bg-positive" : "bg-warn-line"}`}
          />
        )}
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8} strokeLinejoin="round">
          <path d="M4 5h16v11H9l-5 4z" />
        </svg>
        <span className="sr-only sm:not-sr-only">Chat with CEDA</span>
      </button>

      {open && (
        <div
          id="chat-panel"
          ref={panelRef}
          role="dialog"
          aria-labelledby="chat-panel-h"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(100dvh-44px)] flex-col overflow-hidden rounded-t-[12px] border border-border bg-surface shadow-lg min-[521px]:inset-x-auto min-[521px]:right-5 min-[521px]:bottom-[84px] min-[521px]:h-[560px] min-[521px]:max-h-[calc(100vh-140px)] min-[521px]:w-[380px] min-[521px]:rounded-[12px]"
        >
          <header className="grid gap-1 border-b border-rule px-4 py-3.5">
            <div className="flex items-center justify-between">
              <h2 id="chat-panel-h" className="text-[0.95rem]">Chat with CEDA</h2>
              <button type="button" data-close className="btn btn-ghost btn-sm min-h-11 min-w-11 px-2" onClick={close} aria-label="Close chat">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {status && (
              <p className="flex items-center gap-1.5 text-[0.8rem] text-muted">
                <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${dotOn ? "bg-positive" : "bg-warn-line"}`} />
                {status.open ? (status.busy ? "Open · all consultants are busy" : "Open · a consultant can help") : "Closed · leave a message any time"}
              </p>
            )}
          </header>

          {view === "loading" && <p className="p-4 text-muted" aria-live="polite">Checking whether chat is open</p>}

          {view === "error" && (
            <div className="grid gap-3 p-4">
              <p className="notice notice-neg" role="alert">{error}</p>
              <button type="button" className="btn btn-secondary" onClick={load}>Try again</button>
            </div>
          )}

          {view === "start" && status && <StartForm onStarted={(c) => { setConversation(c); setView("chat"); }} />}

          {view === "busy" && status && (
            <div className="grid flex-1 content-start gap-3 overflow-y-auto p-4">
              <p className="notice">
                All our consultants are busy helping other people right now. {status.queue_length > 0 && `${status.queue_length} ${status.queue_length === 1 ? "person is" : "people are"} waiting.`} You can wait in the queue or leave a message.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" onClick={() => setView("start")}>Wait in the queue</button>
                <button type="button" className="btn btn-secondary" onClick={() => setView("message")}>Leave a message</button>
              </div>
              <Assistant onLeaveMessage={() => setView("message")} />
            </div>
          )}

          {view === "closed" && status && (
            <div className="grid flex-1 content-start gap-3 overflow-y-auto p-4">
              <div className="notice notice-info">
                <p className="font-semibold">{closedText(status)}</p>
                <p className="mt-1 text-[0.9rem]">Live chat is open {status.hours}.</p>
              </div>
              <button type="button" className="btn btn-primary justify-self-start" onClick={() => setView("message")}>Leave a message</button>
              <Assistant onLeaveMessage={() => setView("message")} />
            </div>
          )}

          {view === "message" && <LeaveMessage onSent={() => setView("message_sent")} onBack={load} />}

          {view === "message_sent" && (
            <div className="grid content-start gap-3 p-4" aria-live="polite">
              <p className="notice notice-pos">We&apos;ve got your message. A consultant will reply by email on the next working day.</p>
              <button type="button" className="btn btn-secondary justify-self-start" onClick={close}>Close</button>
            </div>
          )}

          {view === "chat" && conversation && (
            <LiveChat
              conversation={conversation}
              onStatus={(s) => setConversation({ ...conversation, status: s })}
              onEnded={() => setView("ended")}
            />
          )}

          {view === "ended" && conversation && <RateChat conversationId={conversation.id} onDone={close} />}
        </div>
      )}
    </>
  );
}

/* ---------------------------------------------------------------------------------- */

function StartForm({ onStarted }: { onStarted: (c: Conversation) => void }) {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("general");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");
    const uid = await ensureSession();
    if (!uid) {
      setError("We couldn't start a chat session. Sign in to your account and try again, or leave a message.");
      setPending(false);
      return;
    }
    const { data, error: insertError } = await createClient()
      .from("conversations")
      .insert({ visitor_id: uid, visitor_name: name.trim() || null, topic, status: "queued" })
      .select("id, status")
      .single();
    setPending(false);
    if (insertError || !data) {
      setError("We couldn't start the chat. Try again in a moment.");
      return;
    }
    onStarted(data as Conversation);
  }

  return (
    <form onSubmit={onSubmit} className="grid flex-1 content-start gap-4 overflow-y-auto p-4" noValidate>
      <p>Dumela. Tell us what it&apos;s about and a CEDA consultant will join you.</p>
      <div>
        <label htmlFor="chat-name" className="field-label">
          Your name <span className="text-[0.8rem] font-normal text-muted">Optional</span>
        </label>
        <input id="chat-name" className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
      </div>
      <div>
        <label htmlFor="chat-topic" className="field-label">What do you need help with?</label>
        <select id="chat-topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {TOPICS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>
      <p className="field-help">Please don&apos;t share your idea itself in chat. Consultants can help with how the portal works.</p>
      <p className="field-error" role="alert">{error}</p>
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Starting" : "Start chat"}</button>
    </form>
  );
}

/* ---------------------------------------------------------------------------------- */

function LiveChat({
  conversation,
  onStatus,
  onEnded,
}: {
  conversation: Conversation;
  onStatus: (s: Conversation["status"]) => void;
  onEnded: () => void;
}) {
  const { messages, addLocal } = useMessages(conversation.id);
  const [position, setPosition] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const status = conversation.status;

  // Status changes (an agent accepts or ends the chat) arrive over Realtime.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`chat-conversation-${conversation.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "ceda", table: "conversations", filter: `id=eq.${conversation.id}` },
        (payload) => onStatus((payload.new as Conversation).status),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // onStatus is a new function each render; the channel only depends on the conversation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id]);

  // Queue position, refreshed every 10 seconds while waiting.
  useEffect(() => {
    if (status !== "queued") return;
    const supabase = createClient();
    const check = () =>
      supabase.rpc("queue_position", { p_conversation: conversation.id }).then(({ data }) => {
        if (typeof data === "number") setPosition(data);
      });
    check();
    const timer = setInterval(check, 10_000);
    return () => clearInterval(timer);
  }, [status, conversation.id]);

  useEffect(() => {
    if (status === "closed") onEnded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error: sendError } = await supabase
      .from("chat_messages")
      .insert({ conversation_id: conversation.id, sender_id: user?.id ?? null, sender_kind: "visitor", body })
      .select("id, conversation_id, sender_kind, body, created_at")
      .single();
    if (sendError || !data) {
      setError("Your message didn't send. Try again.");
      return;
    }
    setText("");
    addLocal(data as Parameters<typeof addLocal>[0]);
  }

  async function endChat() {
    await createClient()
      .from("conversations")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", conversation.id);
    onEnded();
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-rule px-4 py-2 text-[0.85rem]">
        <span aria-live="polite">
          {status === "queued"
            ? position
              ? `You're number ${position} in the queue`
              : "Finding a consultant"
            : "You're chatting with a CEDA consultant"}
        </span>
        <button type="button" className="btn btn-ghost btn-sm min-h-11" onClick={endChat}>End chat</button>
      </div>
      <MessageList messages={messages} viewer="visitor">
        {status === "queued" && messages.length === 0 && (
          <p className="justify-self-center text-center text-[0.8rem] text-muted">
            You can type your question now. A consultant will see it when they join.
          </p>
        )}
      </MessageList>
      <form onSubmit={send} className="border-t border-rule p-2.5">
        <p className="field-error mt-0" role="alert">{error}</p>
        <div className="flex gap-2">
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <input
            id="chat-input"
            className="input min-h-11"
            value={text}
            maxLength={4000}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type your question"
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary btn-sm min-h-11" disabled={!text.trim()}>Send</button>
        </div>
      </form>
    </>
  );
}

/* ---------------------------------------------------------------------------------- */

function RateChat({ conversationId, onDone }: { conversationId: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!rating) {
      setError("Choose a rating from 1 to 5, or close the chat.");
      return;
    }
    const { error: saveError } = await createClient().from("conversations").update({ rating }).eq("id", conversationId);
    if (saveError) setError("We couldn't save your rating. Try again.");
    else setSaved(true);
  }

  if (saved) {
    return (
      <div className="grid content-start gap-3 p-4" aria-live="polite">
        <p className="notice notice-pos">Thank you. Your rating helps us improve live chat.</p>
        <button type="button" className="btn btn-secondary justify-self-start" onClick={onDone}>Close</button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="grid content-start gap-4 p-4">
      <p className="font-semibold">This chat has ended.</p>
      <fieldset>
        <legend className="field-label">How helpful was it?</legend>
        <p className="field-help mt-0 mb-2">1 is not helpful, 5 is very helpful.</p>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-[6px] border border-control font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-primary"
            >
              <input type="radio" name="rating" value={n} className="sr-only" checked={rating === n} onChange={() => setRating(n)} />
              {n}
            </label>
          ))}
        </div>
        <p className="field-error" role="alert">{error}</p>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary">Send rating</button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>Close</button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------------------------- */

function LeaveMessage({ onSent, onBack }: { onSent: () => void; onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ email?: string; message?: string; form?: string }>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter an email address like name@example.com so we can reply.";
    if (message.trim().length < 5) next.message = "Tell us a little more so a consultant can help.";
    setErrors(next);
    if (next.email || next.message) return;

    setPending(true);
    const uid = await ensureSession();
    if (!uid) {
      setErrors({ form: "We couldn't send your message. Sign in to your account and try again." });
      setPending(false);
      return;
    }
    const { error } = await createClient()
      .from("conversations")
      .insert({ visitor_id: uid, status: "ticket", ticket_email: email.trim().toLowerCase(), ticket_message: message.trim() });
    setPending(false);
    if (error) {
      setErrors({ form: "We couldn't send your message. Try again in a moment." });
      return;
    }
    onSent();
  }

  return (
    <form onSubmit={onSubmit} className="grid flex-1 content-start gap-4 overflow-y-auto p-4" noValidate>
      <p>Leave a message and a consultant will reply by email on the next working day.</p>
      <div>
        <label htmlFor="ticket-email" className="field-label">Your email</label>
        <input
          id="ticket-email"
          type="email"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby="ticket-email-error"
        />
        <p id="ticket-email-error" className="field-error" aria-live="polite">{errors.email ?? ""}</p>
      </div>
      <div>
        <label htmlFor="ticket-message" className="field-label">Your message</label>
        <textarea
          id="ticket-message"
          className="input min-h-28"
          value={message}
          maxLength={2000}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby="ticket-message-help ticket-message-error"
        />
        <p id="ticket-message-help" className="field-help">Please don&apos;t include your idea itself.</p>
        <p id="ticket-message-error" className="field-error" aria-live="polite">{errors.message ?? ""}</p>
      </div>
      <p className="field-error" role="alert">{errors.form ?? ""}</p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Sending" : "Send message"}</button>
        <button type="button" className="btn btn-ghost" onClick={onBack}>Back</button>
      </div>
    </form>
  );
}

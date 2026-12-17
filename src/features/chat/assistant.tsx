"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";

type Source = { title: string; href: string };
type Turn = { question: string; answer?: string; sources?: Source[]; offerMessage?: boolean };

const SUGGESTIONS = ["Who can submit an idea?", "How do I prove my idea was first?", "Which authority handles tax?"];

/**
 * The after-hours assistant inside the chat widget. It answers from CEDA's published
 * FAQs, support page, regulator contacts and product list (see /api/ai/assistant).
 */
export function Assistant({ onLeaveMessage }: { onLeaveMessage: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);

  async function ask(q: string) {
    const text = q.trim();
    if (text.length < 2 || pending) return;
    setQuestion("");
    setPending(true);
    setTurns((t) => [...t, { question: text }]);
    let reply: Turn;
    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      const data = await res.json();
      reply = res.ok
        ? { question: text, answer: data.answer, sources: data.sources ?? [], offerMessage: !!data.offerMessage }
        : { question: text, answer: data.error ?? "Something went wrong. Try again, or leave a message.", offerMessage: true };
    } catch {
      reply = { question: text, answer: "We couldn't reach the assistant. Check your connection, or leave a message.", offerMessage: true };
    }
    setTurns((t) => [...t.slice(0, -1), reply]);
    setPending(false);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(question);
  }

  return (
    <section aria-labelledby="assistant-h" className="grid gap-2.5 rounded-[8px] border border-border p-3">
      <div>
        <h3 id="assistant-h" className="text-[0.95rem]">Ask the assistant</h3>
        <p className="text-[0.8rem] text-muted">Answers come only from CEDA&apos;s published FAQs, support page and regulator contacts.</p>
      </div>

      {turns.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="btn btn-secondary btn-sm min-h-11" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <div aria-live="polite" className="grid gap-2.5">
        {turns.map((t, i) => (
          <div key={i} className="grid gap-2">
            <p className="max-w-[85%] justify-self-end rounded-[10px] rounded-br-[3px] bg-ink px-3 py-2 text-[0.95rem] text-on-ink">
              <span className="sr-only">You: </span>
              {t.question}
            </p>
            <div className="max-w-[90%] justify-self-start rounded-[10px] rounded-bl-[3px] bg-raised px-3 py-2 text-[0.95rem]">
              <span className="sr-only">Assistant: </span>
              {t.answer ?? <span className="text-muted">Looking that up</span>}
              {t.sources && t.sources.length > 0 && (
                <p className="mt-1 text-[0.8rem] text-muted">
                  Source:{" "}
                  {t.sources.map((s, j) => (
                    <span key={s.href}>
                      {j > 0 && ", "}
                      <Link href={s.href}>{s.title}</Link>
                    </span>
                  ))}
                </p>
              )}
              {t.offerMessage && (
                <button type="button" className="btn btn-secondary btn-sm mt-2 min-h-11" onClick={onLeaveMessage}>
                  Leave a message
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor="assistant-q" className="sr-only">Your question</label>
        <input
          id="assistant-q"
          className="input min-h-11"
          value={question}
          maxLength={500}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Type your question"
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary btn-sm min-h-11" disabled={pending || question.trim().length < 2}>
          Ask
        </button>
      </form>
    </section>
  );
}

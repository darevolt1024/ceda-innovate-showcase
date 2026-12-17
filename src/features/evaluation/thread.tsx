import { formatDate } from "@/lib/format";
import { MessageForm } from "./message-form";

type Message = { id: string; from_ceda: boolean; kind: string; body: string; created_at: string };

const KIND_LABEL: Record<string, string> = { info_request: "More information requested", resubmission_note: "Resubmission note" };

/** The secure thread with the innovator, as staff see it (no author names). */
export function Thread({ ideaId, messages, back }: { ideaId: string; messages: Message[]; back: string }) {
  return (
    <section className="card mt-6 p-5" aria-labelledby="thread-h">
      <h2 id="thread-h" className="text-lg">Messages with the innovator</h2>
      {messages.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No messages yet.</p>
      ) : (
        <ol className="mt-3 grid gap-3" role="log" aria-label="Messages">
          {messages.map((m) => (
            <li key={m.id} className={`rounded-[6px] p-3 text-sm ${m.from_ceda ? "bg-raised" : "border border-rule"}`}>
              <div className="text-xs text-muted">
                {m.from_ceda ? "CEDA" : "Innovator"} · {formatDate(m.created_at, true)}
                {KIND_LABEL[m.kind] && <b className="ml-1">· {KIND_LABEL[m.kind]}</b>}
              </div>
              <p className="mt-1 whitespace-pre-line">{m.body}</p>
            </li>
          ))}
        </ol>
      )}
      <MessageForm ideaId={ideaId} back={back} />
    </section>
  );
}

"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { formatTime } from "@/lib/format";
import type { ChatMessage } from "./use-messages";

/**
 * Chat bubbles. "Mine" sits on the right in ink, the other side on the left in grey,
 * system lines are small and centred. Screen readers hear who said each line.
 */
export function MessageList({
  messages,
  viewer,
  children,
  label = "Chat messages",
}: {
  messages: ChatMessage[];
  viewer: "visitor" | "agent";
  children?: ReactNode;
  label?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages.length, children]);

  return (
    <div ref={box} role="log" aria-live="polite" aria-label={label} className="grid flex-1 content-start gap-2.5 overflow-y-auto p-3.5">
      {messages.map((m) => {
        if (m.sender_kind === "system") {
          return (
            <p key={m.id} className="justify-self-center text-center text-[0.8rem] text-muted">
              {m.body}
            </p>
          );
        }
        const mine = m.sender_kind === viewer;
        const who = mine ? "You" : m.sender_kind === "agent" ? "CEDA consultant" : m.sender_kind === "assistant" ? "Assistant" : "Visitor";
        return (
          <div
            key={m.id}
            className={`max-w-[80%] rounded-[10px] px-3 py-2 text-[0.95rem] ${
              mine ? "justify-self-end rounded-br-[3px] bg-ink text-on-ink" : "justify-self-start rounded-bl-[3px] bg-raised text-text"
            }`}
          >
            <span className="sr-only">{who}: </span>
            <span className="whitespace-pre-wrap break-words">{m.body}</span>
            <span className={`mt-1 block text-[0.7rem] ${mine ? "opacity-70" : "text-muted"}`}>{formatTime(m.created_at)}</span>
          </div>
        );
      })}
      {children}
    </div>
  );
}

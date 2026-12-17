"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_kind: "visitor" | "agent" | "system" | "assistant";
  body: string;
  created_at: string;
};

/**
 * Loads the messages of one conversation and keeps them live with Realtime
 * (postgres_changes on chat_messages filtered by conversation_id). RLS decides who may read.
 */
export function useMessages(conversationId: string | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (!conversationId) return;
    const supabase = createClient();
    let cancelled = false;

    const add = (m: ChatMessage) =>
      setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));

    supabase
      .from("chat_messages")
      .select("id, conversation_id, sender_kind, body, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at")
      .then(({ data }) => {
        if (!cancelled) setMessages((data ?? []) as ChatMessage[]);
      });

    const channel = supabase
      .channel(`chat-messages-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "ceda", table: "chat_messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => add(payload.new as ChatMessage),
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [conversationId]);

  /** Shows a message we just inserted straight away, before Realtime echoes it back. */
  const addLocal = (m: ChatMessage) =>
    setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));

  return { messages: conversationId ? messages : [], addLocal };
}

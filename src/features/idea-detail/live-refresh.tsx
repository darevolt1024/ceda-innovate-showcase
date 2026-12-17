"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Listens for changes to this idea and to the user's notifications, and re-renders
 * the server page when one arrives. RLS applies to Realtime, so only rows the user
 * may read come through. Renders nothing.
 */
export function LiveRefresh({ userId, ideaId }: { userId: string; ideaId?: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`live-${ideaId ?? "notifications"}-${userId}`);
    if (ideaId) {
      channel.on("postgres_changes", { event: "*", schema: "ceda", table: "ideas", filter: `id=eq.${ideaId}` }, () => router.refresh());
    }
    channel.on("postgres_changes", { event: "*", schema: "ceda", table: "notifications", filter: `user_id=eq.${userId}` }, () => router.refresh());
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, ideaId, router]);

  return null;
}

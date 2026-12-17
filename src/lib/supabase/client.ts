"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/db/types";

let client: ReturnType<typeof createBrowserClient<Database, "ceda">> | undefined;

/** Browser client (Realtime, chat). Same RLS as the server client. */
export function createClient() {
  client ??= createBrowserClient<Database, "ceda">(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { db: { schema: "ceda" } },
  );
  return client;
}

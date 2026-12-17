import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/features/auth/schemas";

const OTP_TYPES: EmailOtpType[] = ["signup", "recovery", "magiclink", "email", "invite", "email_change"];

/**
 * Every link in a Supabase email lands here. Two shapes arrive:
 *  - ?code=...            (PKCE: the browser that asked for the email holds the verifier cookie)
 *  - ?token_hash=&type=   (custom email templates; works in any browser)
 * We swap either one for a session cookie, then send the person on to ?next=.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  let next = safeNext(url.searchParams.get("next"));

  const supabase = await createClient();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
    if (ok && type === "recovery") next = "/auth/reset";
  }

  if (ok) {
    await supabase.rpc("log_event", { p_action: "auth.email_link_used", p_detail: { type: type ?? "code" } });
    return NextResponse.redirect(new URL(next, request.url));
  }

  // The link was used already, expired, or opened in a different browser from the one
  // that asked for it. Supabase may still have confirmed the email, so we say so gently.
  const failed = new URL("/auth/sign-in", request.url);
  failed.searchParams.set("link", next === "/auth/reset" ? "reset-expired" : "expired");
  return NextResponse.redirect(failed);
}

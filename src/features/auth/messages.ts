import { isAuthWeakPasswordError, type AuthError } from "@supabase/supabase-js";

/** Plain-language versions of the Supabase Auth errors people can actually hit. */
export function passwordErrorMessage(error: AuthError): string {
  if (isAuthWeakPasswordError(error) && error.reasons.includes("pwned")) {
    return "This password has appeared in a data breach. Choose another.";
  }
  if (error.code === "weak_password") return "That password is too easy to guess. Make it longer, or mix in numbers and a short phrase.";
  if (error.code === "same_password") return "Choose a password you haven't used here before.";
  if (error.code === "invalid_credentials" || /current password/i.test(error.message)) return "Your current password isn't right. Check it and try again.";
  return rateOrGeneric(error);
}

export function rateOrGeneric(error: AuthError): string {
  // The hourly email cap can take up to an hour to clear, so "a minute" would mislead.
  if (error.code === "over_email_send_rate_limit") {
    return "We can't send more emails right now because too many were sent in the last hour. Please try again in an hour.";
  }
  if (error.status === 429 || error.code?.startsWith("over_")) {
    return "Too many attempts in a short time. Wait a minute, then try again.";
  }
  return "Something went wrong on our side. Try again, and if it keeps happening use Help to contact us.";
}

/** Sign-in failures never say whether an account exists. */
export const SIGN_IN_FAILED =
  "We couldn't sign you in with those details. Check your email and password, or ask for a one-time code instead. If you registered recently, confirm your email first.";
export const CODE_FAILED = "That code didn't work. It may have expired or been mistyped. Ask for a new one and try again.";

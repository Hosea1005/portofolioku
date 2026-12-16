import type { MessageKey } from "@/lib/i18n";

/** Terjemahkan error Better Auth ke pesan yang menyebut penyebab dan langkah berikutnya. */
export function authErrorKey(error: { code?: string; status?: number } | null | undefined): MessageKey {
  if (error?.status === 429) return "auth.errors.rateLimited";
  switch (error?.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "auth.errors.invalidCredentials";
    case "EMAIL_NOT_VERIFIED":
      return "auth.errors.emailNotConfirmed";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "auth.errors.emailTaken";
    case "PASSWORD_TOO_SHORT":
      return "auth.errors.passwordTooShort";
    case "INVALID_EMAIL":
      return "auth.errors.emailInvalid";
    case "INVALID_TOKEN":
    case "TOKEN_EXPIRED":
      return "auth.errors.linkInvalid";
    case "INVALID_CODE":
    case "INVALID_TWO_FACTOR_COOKIE":
      return "admin.mfa.wrongCode";
    case "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE":
    case "ACCOUNT_TEMPORARILY_LOCKED":
      return "auth.errors.rateLimited";
    default:
      return "auth.errors.server";
  }
}

/** Error dari redirect OAuth atau link email (?error=...). */
export function linkErrorKey(code: string | null): MessageKey | undefined {
  if (!code) return undefined;
  if (code === "account_not_linked") return "auth.errors.googleNotLinked";
  if (code === "access_denied") return "auth.errors.googleCancelled";
  if (code === "state_mismatch" || code === "please_restart_the_process" || code === "invalid_code") return "auth.errors.googleRetry";
  if (code === "email_not_found" || code === "email_doesn't_match") return "auth.errors.googleNoEmail";
  if (code === "INVALID_TOKEN" || code === "TOKEN_EXPIRED" || code === "invalid_token") return "auth.errors.linkInvalid";
  return "auth.errors.server";
}

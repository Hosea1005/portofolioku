import type { MessageKey } from "@/lib/i18n";

/** Terjemahkan kode error Supabase Auth ke pesan yang menyebut penyebab dan langkah berikutnya. */
export function authErrorKey(code: string | undefined): MessageKey {
  switch (code) {
    case "invalid_credentials":
      return "auth.errors.invalidCredentials";
    case "email_not_confirmed":
      return "auth.errors.emailNotConfirmed";
    case "user_already_exists":
    case "email_exists":
      return "auth.errors.emailTaken";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "auth.errors.rateLimited";
    case "weak_password":
      return "auth.errors.passwordTooShort";
    case "same_password":
      return "auth.errors.samePassword";
    case "otp_expired":
    case "flow_state_expired":
    case "flow_state_not_found":
      return "auth.errors.linkInvalid";
    case "session_not_found":
    case "session_expired":
      return "auth.errors.sessionMissing";
    default:
      return "auth.errors.server";
  }
}

import type { Texts } from "../i18n";

export type Problem = { field?: "email" | "password" | "code"; text: string };
type ClerkError = { errors?: { code?: string; longMessage?: string; meta?: { paramName?: string } }[] };

/** Says in the language of the page what went wrong, and next to which field. */
export function explain(error: unknown, t: Texts): Problem {
  const e = t.auth.error;
  const first = (error as ClerkError)?.errors?.[0];
  switch (first?.code) {
    case undefined:
      return { text: /network|fetch|time|offline|load/i.test(String((error as Error)?.message)) ? e.offline : e.generic };
    case "form_identifier_not_found":
      return { field: "email", text: e.unknown };
    case "strategy_for_user_invalid":
      return { field: "email", text: e.usesGoogle };
    case "form_param_format_invalid":
      return first?.meta?.paramName === "code" ? { field: "code", text: e.codeWrong } : { field: "email", text: e.email };
    case "form_password_incorrect":
      return { field: "password", text: e.passwordWrong };
    case "form_code_incorrect":
      return { field: "code", text: e.codeWrong };
    case "verification_expired":
    case "verification_failed":
      return { field: "code", text: e.codeExpired };
    case "too_many_requests":
    case "user_locked":
      return { text: e.tooMany };
    case "external_account_not_found":
      return { text: e.googleUnknown };
  }
  console.warn("Sign-in problem:", first?.code, first?.longMessage);
  return { text: e.generic };
}

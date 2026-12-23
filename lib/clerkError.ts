import { isClerkAPIResponseError } from "@clerk/expo";
import type { TFunction } from "i18next";

export type Problem = {
  /** The field it belongs to. Without one it concerns the whole form. */
  field?: "name" | "email" | "password" | "code";
  text: string;
  /** Lets a form offer the way out: sign in instead, create an account. */
  code?: string;
};

export const isOffline = (error: unknown) => /network|fetch|timed? ?out|internet|offline/i.test(error instanceof Error ? error.message : String(error));

/** Clerk and Convex wait for the network without end. A form gives up after a while, and says so. */
export async function inTime<T>(work: Promise<T>, ms = 15000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("timed out")), ms)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Says in the user's language what went wrong, and next to which field. */
export function explain(error: unknown, t: TFunction): Problem {
  if (!isClerkAPIResponseError(error)) {
    if (isOffline(error)) return { text: t("auth.error.offline") };
    console.warn("Sign-in problem:", error);
    return { text: t("auth.error.generic") };
  }

  const first = error.errors[0];
  const code = first?.code;
  switch (code) {
    case "form_identifier_not_found":
      return { field: "email", text: t("auth.error.unknown"), code };
    case "form_identifier_exists":
      return { field: "email", text: t("auth.error.exists"), code };
    case "strategy_for_user_invalid":
      return { field: "email", text: t("auth.error.usesGoogle"), code };
    case "form_password_incorrect":
      return { field: "password", text: t("auth.error.passwordWrong"), code };
    case "form_password_pwned":
    case "form_password_not_strong_enough":
      return { field: "password", text: t("auth.error.passwordWeak"), code };
    case "form_password_length_too_short":
      return { field: "password", text: t("auth.error.passwordShort"), code };
    case "form_code_incorrect":
      return { field: "code", text: t("auth.error.codeWrong"), code };
    case "verification_expired":
    case "verification_failed":
      return { field: "code", text: t("auth.error.codeExpired"), code };
    case "too_many_requests":
    case "user_locked":
      return { text: t("auth.error.tooMany"), code };
    case "form_param_format_invalid":
      if (first?.meta?.paramName === "email_address" || first?.meta?.paramName === "identifier")
        return { field: "email", text: t("auth.error.email"), code };
  }
  console.warn("Sign-in problem:", code, first?.longMessage);
  return { text: t("auth.error.generic"), code };
}

/** Checked before anything is sent. */
export function emailProblem(address: string, t: TFunction) {
  if (!address) return t("auth.error.emailMissing");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) return t("auth.error.email");
}

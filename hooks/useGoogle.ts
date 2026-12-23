import { useSSO } from "@clerk/expo";
import { isOffline } from "@/lib/clerkError";
import * as Linking from "expo-linking";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useWarmUpBrowser } from "./useWarmUpBrowser";

/** Sign in or sign up with Google. The Convex row is created by <UserSync /> once the session is active. */
export function useGoogle() {
  const { startSSOFlow } = useSSO();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<string>();
  useWarmUpBrowser();

  const start = async () => {
    if (loading) return;
    setLoading(true);
    setProblem(undefined);
    try {
      const { createdSessionId, setActive, authSessionResult } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: Linking.createURL("/oauth-native-callback", { scheme: "sinoticket" }),
      });
      if (createdSessionId && setActive) await setActive({ session: createdSessionId });
      // Without a network Clerk has not even loaded.
      else if (!authSessionResult) setProblem(t("auth.error.offline"));
      // Closing the Google page is a choice, not an error.
      else if (authSessionResult.type === "success") setProblem(t("auth.error.google"));
    } catch (error) {
      console.warn("Google sign-in failed:", error);
      setProblem(t(isOffline(error) ? "auth.error.offline" : "auth.error.google"));
    } finally {
      setLoading(false);
    }
  };

  return { start, loading, problem };
}

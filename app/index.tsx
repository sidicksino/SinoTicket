import { Screen } from "@/components/ui/Screen";
import { loadTurn } from "@/components/ui/Spin3D";
import { tappedTicket } from "@/hooks/usePushNotifications";
import { hasSeenOnboarding } from "@/lib/onboarding";
import { useSession } from "@/lib/session";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

/** After this long, stop waiting for Clerk. */
const PATIENCE_MS = 2500;

/** The crossroads. Nobody sees this page: the intro covers it until the next one stands. */
export default function Index() {
  const session = useSession();
  const [onboarded, setOnboarded] = useState<boolean>();
  const [late, setLate] = useState(false);

  useEffect(() => {
    hasSeenOnboarding().then((seen) => {
      setOnboarded(seen);
      if (!seen) loadTurn("arch").catch(() => {});
    });
    const timer = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  if (session === "in") return <Redirect href={tappedTicket() ?? "/(root)/(tabs)/home"} />;
  if (onboarded === undefined || (session === "wait" && !late)) return <Screen paper="azur">{null}</Screen>;
  return <Redirect href={onboarded ? "/(auth)/welcome" : "/(auth)/onboarding"} />;
}

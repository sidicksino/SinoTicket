import LoadingScreen from "@/components/LoadingScreen";
import { useSession } from "@/lib/session";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

/** The page Google comes back to. The sign-in page underneath finishes the work, this one only waits for it. */
export default function OAuthCallback() {
  const session = useSession();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 12000);
    return () => clearTimeout(timer);
  }, []);
  if (session === "in") return <Redirect href="/(root)/(tabs)/home" />;
  if (late) return <Redirect href="/(auth)/welcome" />;
  return <LoadingScreen />;
}

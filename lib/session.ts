import { useAuth, useClerk } from "@clerk/expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const KEY = "sinoticket_signed_in";

export const rememberSession = (signedIn: boolean) =>
  void AsyncStorage.setItem(KEY, signedIn ? "1" : "0").catch(() => {});

/**
 * What Clerk really knows. Without a network, and without a saved copy of its own, it stands in an empty visitor
 * ("client_DUMMY_ID") who looks signed out. That only means "I don't know yet".
 */
export function useKnownSession() {
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const visitor = useSyncExternalStore(
    useCallback((changed) => clerk.addListener(changed), [clerk]),
    () => clerk.client?.id ?? "",
  );
  const signedIn = !!isSignedIn;
  return { known: isLoaded && (signedIn || !/dummy/i.test(visitor)), signedIn };
}

/** Who is here? Until Clerk can say, someone who was signed in last time is let in: tickets must open at the door, reception or not. */
export function useSession(): "in" | "out" | "wait" {
  const { known, signedIn } = useKnownSession();
  const [before, setBefore] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => setBefore(v === "1")).catch(() => {});
  }, []);
  if (known) return signedIn ? "in" : "out";
  return before ? "in" : "wait";
}

import { useKnownSession } from "@/lib/session";
import { useConvexConnectionState } from "convex/react";
import { createContext, use, useEffect, useState, type ReactNode } from "react";

/** Short gaps are normal on a mobile network. Only a longer one is worth a message. */
const GAP = 3000;
/** Nobody has refused yet, there is just no answer: a slow network, or one without any data left. */
const SILENCE = 10000;

const Online = createContext(true);

/** False once the server has been out of reach for a while. */
export const useOnline = () => use(Online);

/** Watches the way to the server once for the whole app, so a page that opens offline knows it at once. */
export function OnlineProvider({ children }: { children: ReactNode }) {
  const { isWebSocketConnected, connectionRetries } = useConvexConnectionState();
  const { known } = useKnownSession();
  // Without Clerk the server does not know who is asking.
  const there = isWebSocketConnected && known;
  const refused = connectionRetries > 0;
  const [gone, setGone] = useState(false);
  if (there && gone) setGone(false);

  useEffect(() => {
    if (there) return;
    const patience = refused ? GAP : SILENCE;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      const since = Date.now();
      // The phone may have slept in between. It gets a new chance to connect before the app says anything.
      timer = setTimeout(() => (Date.now() - since > patience + 1000 ? wait() : setGone(true)), patience);
    };
    wait();
    return () => clearTimeout(timer);
  }, [there, refused]);

  return <Online value={there || !gone}>{children}</Online>;
}

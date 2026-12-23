import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { useCallback, useEffect, useState } from "react";
import type { EventRow } from "./events";

const PATIENCE = 12000;

/** The next events, asked once: a visitor who only looks needs no open line to the server. */
export function useWhatsOn(limit: number) {
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let alive = true;
    const url = import.meta.env.VITE_CONVEX_URL;
    const late = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("No answer")), PATIENCE));
    const asked = url ? new ConvexHttpClient(url).query(anyApi.events.list, { limit }) : Promise.reject(new Error("Missing VITE_CONVEX_URL"));
    Promise.race([asked, late]).then(
      (answer) => alive && setEvents((answer as { events: EventRow[] }).events),
      (error) => {
        console.error("Events could not be fetched", error);
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [limit, turn]);

  const again = useCallback(() => {
    setFailed(false);
    setTurn((n) => n + 1);
  }, []);
  return { events, failed, again };
}

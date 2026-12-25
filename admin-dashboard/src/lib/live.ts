import { useConvexConnectionState, useQueries } from "convex/react";
import { getFunctionName, makeFunctionReference, type FunctionReference } from "convex/server";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, errorMessage } from "./api";
import type { EventRow, Section, Venue } from "./events";
import { report } from "./sentry";

export type Live<T> = {
  data: T | undefined;
  /** The server answered, and said no. */
  error: string | null;
  loading: boolean;
  /** Nobody has answered for a while. */
  silent: boolean;
  /** What you see belongs to the question before; the new answer is on its way. */
  stale: boolean;
};

const PATIENCE = 9000;

/** A live query. Unlike useQuery it never throws, and it keeps the last answer on screen while the next one loads. */
export function useLive<T = any>(ref: FunctionReference<"query">, args: Record<string, unknown> | "skip"): Live<T> {
  // api.events.list is a new object every time it is read; its name is not.
  const name = getFunctionName(ref);
  const key = args === "skip" ? "skip" : JSON.stringify(args);
  const queries = useMemo(() => (key === "skip" ? {} : { q: { query: makeFunctionReference<"query">(name), args: JSON.parse(key) } }), [name, key]);
  const result = (useQueries(queries as any) as Record<string, unknown>).q;
  const failed = result instanceof Error;
  useEffect(() => {
    if (result instanceof Error) report(result);
  }, [result]);
  const fresh = failed ? undefined : (result as T | undefined);

  const last = useRef<T | undefined>(undefined);
  useEffect(() => {
    if (fresh !== undefined) last.current = fresh;
    if (key === "skip") last.current = undefined;
  }, [fresh, key]);

  const waiting = key !== "skip" && fresh === undefined && !failed;
  const silent = useLate(waiting);
  const data = fresh ?? (waiting ? last.current : undefined);
  return { data, error: failed ? errorMessage(result) : null, loading: waiting && data === undefined, silent, stale: waiting && data !== undefined };
}

/** True once something has been going on for too long. */
export function useLate(active: boolean, ms = PATIENCE) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setLate(true), ms);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [active, ms]);
  return active && late;
}

/** The line to the server is down. Short breaks are not worth mentioning. */
export function useOffline() {
  const { isWebSocketConnected } = useConvexConnectionState();
  return useLate(!isWebSocketConnected, 3500);
}

/** One's own events; for an admin, everybody's. */
export const useEvents = () => useLive<{ events: EventRow[] }>(api.events.managed, {});
export const useVenues = () => useLive<{ venues: Venue[] }>(api.venues.list, {});
export const useSections = () => useLive<{ sections: Section[] }>(api.sections.list, {});

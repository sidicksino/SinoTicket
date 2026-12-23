import { api, useLiveQuery } from "@/lib/convex";
import { recall } from "@/lib/events";

/** An event, live. What was on the page before is used until the server answers, so nothing starts empty. */
export function useEvent(id: string) {
  const { data, loading, error, isOffline } = useLiveQuery(api.events.get, { id });
  return { event: data ? data.event : recall(id), loading, error, isOffline };
}

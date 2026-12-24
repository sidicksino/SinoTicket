import { ConvexReactClient } from "convex/react";
import { anyApi } from "convex/server";
import { ConvexError } from "convex/values";
import { report } from "./sentry";

const convexUrl = import.meta.env.VITE_CONVEX_URL;

if (!convexUrl) {
  throw new Error("Missing VITE_CONVEX_URL in environment variables");
}

/** Shared Convex client. Auth is attached by ConvexProviderWithClerk in main.tsx. */
export const convex = new ConvexReactClient(convexUrl);

/**
 * References to the backend functions in /convex (e.g. api.events.list).
 * Untyped on purpose so the dashboard builds on its own, without the
 * repo-root node_modules that the generated types depend on.
 */
export const api = anyApi;

/** Human-readable message from a Convex error (strips the transport noise). */
export function errorMessage(err: unknown): string {
  if (err instanceof ConvexError) {
    return typeof err.data === "string" ? err.data : JSON.stringify(err.data);
  }
  const message = err instanceof Error ? err.message : String(err);
  const match = message.match(/Uncaught (?:Convex)?Error: (.*?)(?:\n|$)/);
  return match ? match[1] : message;
}

/** Convex waits for the network without end. A form gives up after a while, and says so. */
const PATIENCE = 20000;
export const NO_ANSWER = "no-answer";

export type Outcome = { success: boolean; message?: string; [key: string]: any };

/**
 * Awaits a Convex call and reports the outcome as a value instead of throwing:
 *   const data = await call(convex.mutation(api.venues.add, {...}));
 *   if (data.success) { ... } else { setError(data.message); }
 * When nobody answers in time, the message is NO_ANSWER. `patience: 0` waits as long as it takes.
 */
export async function call(request: Promise<any>, patience = PATIENCE): Promise<Outcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      if (patience) timer = setTimeout(() => reject(new Error(NO_ANSWER)), patience);
    });
    return { success: true, ...(await Promise.race([request, late])) };
  } catch (err) {
    if (!(err instanceof Error && err.message === NO_ANSWER)) report(err);
    return { success: false, message: errorMessage(err) };
  } finally {
    clearTimeout(timer);
  }
}

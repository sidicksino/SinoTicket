import * as Sentry from "@sentry/react";
import { ConvexError } from "convex/values";
import { useEffect } from "react";
import { Routes, createRoutesFromChildren, matchRoutes, useLocation, useNavigationType } from "react-router-dom";

/**
 * Tells Sentry what goes wrong in people's browsers. Imported first by main.tsx, so that it also sees what
 * breaks while the page starts. Without VITE_SENTRY_DSN nothing is sent.
 *
 * A report says what broke, never who it happened to. The mobile app has the same rules in lib/sentry.ts.
 */
const dsn = import.meta.env.VITE_SENTRY_DSN;

const SECRETS: [RegExp, string][] = [
  [/[^\s@<>"'()=]+@[^\s@<>"'()]+\.[a-z]{2,}/gi, "[e-mail]"],
  [/SINO_TK_\w+/g, "[ticket]"],
  // What follows the ? in an address can hold a session.
  [/(\w+:\/\/[^\s?"'<>]*|\/[^\s?"'<>]*)\?[^\s"'<>]+/g, "$1"],
];
const clean = (text: string) => SECRETS.reduce((words, [secret, instead]) => words.replace(secret, instead), text);

/** The same, for everything a small object holds. */
function cleanAll<T>(value: T, depth = 5): T {
  if (typeof value === "string") return clean(value) as T;
  if (!value || typeof value !== "object" || depth === 0) return value;
  if (Array.isArray(value)) return value.map((one) => cleanAll(one, depth - 1)) as T;
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, cleanAll(one, depth - 1)])) as T;
}

Sentry.init({
  dsn,
  enabled: !!dsn,
  environment: import.meta.env.DEV ? "development" : "production",
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },

  // How fast pages open: every time while building, one visit in ten for real people.
  tracesSampleRate: import.meta.env.DEV ? 1 : 0.1,
  // Clerk and Convex do not write to this Sentry, so they need no mark on what we ask them.
  tracePropagationTargets: [],

  // A film of the last minute, only when something broke, with every word and picture painted over.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1,

  integrations: [
    Sentry.reactRouterV6BrowserTracingIntegration({ useEffect, useLocation, useNavigationType, createRoutesFromChildren, matchRoutes }),
    Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
  ],

  beforeBreadcrumb(crumb) {
    if (crumb.category === "console") return { ...crumb, message: clean(crumb.message ?? ""), data: undefined };
    return { ...crumb, message: crumb.message && clean(crumb.message), data: cleanAll(crumb.data) };
  },
  beforeSend(event) {
    if (event.message) event.message = clean(event.message);
    for (const one of event.exception?.values ?? []) if (one.value) one.value = clean(one.value);
    event.request = cleanAll(event.request);
    event.extra = cleanAll(event.extra);
    return event;
  },
  beforeSendLog(log) {
    // A log is a line, not a book. Its attributes hold the parts of the message once more, each in full.
    const attributes = Object.entries(log.attributes ?? {}).filter(([key]) => !key.startsWith("sentry.message."));
    return { ...log, message: clean(String(log.message)).slice(0, 500), attributes: cleanAll(Object.fromEntries(attributes)) };
  },
});

if (dsn)
  window.addEventListener("load", () =>
    setTimeout(async () => {
      const { replayIntegration } = await import("./replay");
      Sentry.addIntegration(replayIntegration({ maskAllText: true, maskAllInputs: true, blockAllMedia: true, beforeAddRecordingEvent: (event) => cleanAll(event) }));
    }, 2000),
  );

/** Stands in for <Routes>, so that Sentry files a page under "/events/:id" and not under every single event. */
export const SentryRoutes = Sentry.withSentryReactRouterV6Routing(Routes);

/**
 * For errors that are caught and shown politely. A ConvexError is the backend saying no for a good reason
 * ("This event has sold tickets"): that is no fault, and stays here.
 */
export function report(error: unknown) {
  if (error instanceof ConvexError) return;
  // All answers of the server come through the same few lines. Its functions are told apart by name instead.
  const [, name] = String(error).match(/\[CONVEX \w+\(([^)]+)\)\]/) ?? [];
  Sentry.captureException(error, name ? { fingerprint: ["convex", name], tags: { "convex.function": name } } : undefined);
}

export { Sentry };

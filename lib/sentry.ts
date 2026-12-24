import * as Sentry from "@sentry/react-native";
import { ConvexError } from "convex/values";

/**
 * Tells Sentry what goes wrong on people's phones. Imported first by app/_layout.tsx, so that it also sees
 * what breaks while the app starts. Without EXPO_PUBLIC_SENTRY_DSN nothing is sent.
 *
 * A report says what broke, never who it happened to: no names, no e-mail addresses, no ticket codes.
 */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

const SECRETS: [RegExp, string][] = [
  [/[^\s@<>"'()=]+@[^\s@<>"'()]+\.[a-z]{2,}/gi, "[e-mail]"],
  [/SINO_TK_\w+/g, "[ticket]"],
  // What follows the ? in an address can hold a session.
  [/(\w+:\/\/[^\s?"'<>]*)\?[^\s"'<>]+/g, "$1"],
];
const clean = (text: string) => SECRETS.reduce((words, [secret, instead]) => words.replace(secret, instead), text);

/** The same, for everything a small object holds. */
function cleanAll<T>(value: T, depth = 4): T {
  if (typeof value === "string") return clean(value) as T;
  if (!value || typeof value !== "object" || depth === 0) return value;
  if (Array.isArray(value)) return value.map((one) => cleanAll(one, depth - 1)) as T;
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  const kept = Object.entries(value).filter(([key]) => key !== "http.query");
  return Object.fromEntries(kept.map(([key, one]) => [key, cleanAll(one, depth - 1)])) as T;
}

/** A log is a line, not a book: React adds the whole tree of components to an error. */
const line = (text: string) => clean(text).slice(0, 500);

Sentry.init({
  dsn,
  enabled: !!dsn,
  environment: __DEV__ ? "development" : "production",
  sendDefaultPii: false,

  // How fast pages open and answers come: every time while building, one visit in ten for real people.
  tracesSampleRate: __DEV__ ? 1 : 0.1,
  // Clerk and Convex do not write to this Sentry, so they need no mark on what we ask them.
  tracePropagationTargets: [],

  // A film of the last minute, only when something broke, with every word and picture painted over.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1,

  enableLogs: true,
  integrations: [
    Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: true }),
    Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
    Sentry.mobileReplayIntegration({
      maskAllText: true,
      maskAllImages: true,
      maskAllVectors: true,
      // Sentry does not know these by itself: what Skia draws, expo-image and the camera.
      maskedViewClasses: [
        "SkiaUIView",
        "ExpoImage.ImageView",
        "ExpoCamera.CameraView",
        "com.shopify.reactnative.skia.SkiaBaseView",
        "expo.modules.image.ExpoImageViewWrapper",
        "expo.modules.camera.ExpoCameraView",
      ],
    }),
  ],

  beforeBreadcrumb(crumb) {
    // The label of what was touched can be somebody's name.
    if (crumb.category === "touch") return { ...crumb, message: "Touch", data: undefined };
    if (crumb.category === "console") return { ...crumb, message: clean(crumb.message ?? ""), data: undefined };
    return { ...crumb, message: crumb.message && clean(crumb.message), data: cleanAll(crumb.data) };
  },
  beforeSend(event) {
    if (event.message) event.message = clean(event.message);
    for (const one of event.exception?.values ?? []) if (one.value) one.value = clean(one.value);
    event.extra = cleanAll(event.extra);
    // Those of the native side did not come past beforeBreadcrumb.
    event.breadcrumbs = event.breadcrumbs?.map((crumb) => ({ ...crumb, message: crumb.message && line(crumb.message), data: cleanAll(crumb.data) }));
    return event;
  },
  beforeSendLog(log) {
    // The parts of the message once more, each in full.
    const attributes = Object.entries(log.attributes ?? {}).filter(([key]) => !key.startsWith("sentry.message."));
    return { ...log, message: line(String(log.message)), attributes: cleanAll(Object.fromEntries(attributes)) };
  },
  beforeSendSpan(span) {
    if (span.description) span.description = clean(span.description);
    span.data = cleanAll(span.data);
    return span;
  },
});

/**
 * For errors that are caught and shown politely. A ConvexError is the backend saying no for a good reason
 * ("Sold out"): that is no fault, and stays here.
 */
export function report(error: unknown, more?: { componentStack?: string | null }) {
  if (error instanceof ConvexError) return;
  // All answers of the server come through the same few lines. Its functions are told apart by name instead.
  const [, name] = String(error).match(/\[CONVEX \w+\(([^)]+)\)\]/) ?? [];
  Sentry.captureException(error, {
    ...(name && { fingerprint: ["convex", name], tags: { "convex.function": name } }),
    ...(more?.componentStack && { contexts: { react: { componentStack: more.componentStack } } }),
  });
}

export { Sentry };

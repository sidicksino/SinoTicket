import * as SplashScreen from "expo-splash-screen";
import { useSyncExternalStore } from "react";

/**
 * From tapping the icon to the first page, without a single empty frame:
 *
 *  1. The system shows the launch screen: a ticket on blue.
 *  2. components/Intro lies over the whole app with the same ticket in the same place. Once it is painted,
 *     it hides the launch screen.
 *  3. Meanwhile the first page is built underneath. When it is there, the intro goes away and the page starts
 *     its own entrance (`useIntroRunning` tells it when).
 *
 * When a link opens some other page there is no intro, and the root layout hides the launch screen.
 */
let hidden = false;

export function hideNativeSplash() {
  if (hidden) return;
  hidden = true;
  SplashScreen.hideAsync().catch((error) => {
    console.warn("Splash hide failed:", error);
  });
}

let running = false;
const listeners = new Set<() => void>();

export function setIntroRunning(on: boolean) {
  if (running === on) return;
  running = on;
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/** True while the intro still covers the page. */
export const useIntroRunning = () => useSyncExternalStore(subscribe, () => running);

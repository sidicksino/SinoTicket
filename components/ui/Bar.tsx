import { StatusBar } from "expo-status-bar";
import { useId, useLayoutEffect, useSyncExternalStore } from "react";

type Style = "light" | "dark";

/** Every page that asks for a colour, the newest last. The newest one decides. */
let asked: { id: string; style: Style }[] = [];
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/**
 * Colour of the clock and battery while this is mounted.
 *
 * Android listens to `StatusBar`. iOS asks the page in front instead, and the pages of the stack
 * only know the theme of the phone: the root stack hands them this colour, see `useBarStyle`.
 */
export function Bar({ style }: { style: Style }) {
  const id = useId();
  useLayoutEffect(() => {
    // A new colour keeps its place in the row: a change of theme must not bring the page below to the front.
    asked = asked.some((one) => one.id === id) ? asked.map((one) => (one.id === id ? { id, style } : one)) : [...asked, { id, style }];
    tell();
  }, [id, style]);
  useLayoutEffect(
    () => () => {
      asked = asked.filter((one) => one.id !== id);
      tell();
    },
    [id],
  );
  return <StatusBar style={style} />;
}

/** The colour asked for by the newest `Bar`. Only for the root stack. */
export const useBarStyle = () => useSyncExternalStore(listen, () => asked.at(-1)?.style, () => undefined);

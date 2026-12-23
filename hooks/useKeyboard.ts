import { useEffect, useState } from "react";
import { Dimensions, Keyboard, Platform } from "react-native";

/** A keyboard with a row of suggestions is this much higher than one without, at most. */
const SUGGESTIONS = 70;

/**
 * How far down the page the keyboard begins, or undefined while it is away.
 *
 * A password has no row of suggestions, so its keyboard is a little lower. That is ignored while you go from field to
 * field, or the page would hop up and down.
 */
export function useKeyboard() {
  const [top, setTop] = useState<number>();

  useEffect(() => {
    const ios = Platform.OS === "ios";
    const shown = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", ({ endCoordinates: end }) => {
      const y = ios ? Dimensions.get("screen").height - end.height : end.screenY;
      setTop((before) => (before !== undefined && y > before && y - before < SUGGESTIONS ? before : y));
    });
    const gone = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setTop(undefined));
    return () => {
      shown.remove();
      gone.remove();
    };
  }, []);

  return top;
}

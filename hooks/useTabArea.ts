import { Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Height of the tab bar on Android. On iOS it is part of the safe area. */
const BAR = 80;

/**
 * The room a page has inside the tabs. On iOS a page runs on behind the tab bar, and `bottom` is what the
 * bar covers. On Android a page ends where the bar begins.
 */
export function useTabArea() {
  const { top, bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  if (Platform.OS === "ios") return { width, height, top, bottom };
  return { width, height: height - bottom - BAR, top, bottom: 0 };
}

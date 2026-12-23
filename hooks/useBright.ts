import * as Brightness from "expo-brightness";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

const quiet = (p: Promise<unknown>) => void p.catch(() => {});

/** While a code is held up at the door, the screen is as bright as it gets and does not fall asleep. */
export function useBright(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let wanted = true;
    let before: number | null = null;

    const up = async () => {
      wanted = true;
      const now = await Brightness.getBrightnessAsync();
      if (!wanted) return;
      before ??= now;
      await Brightness.setBrightnessAsync(1);
    };
    // Back to how it was, also when a call comes in or you go to another app.
    const down = () => {
      wanted = false;
      if (before === null) return;
      quiet(Platform.OS === "android" ? Brightness.restoreSystemBrightnessAsync() : Brightness.setBrightnessAsync(before));
      before = null;
    };

    quiet(up());
    quiet(activateKeepAwakeAsync("door"));
    const app = AppState.addEventListener("change", (state) => (state === "active" ? quiet(up()) : down()));
    return () => {
      app.remove();
      down();
      quiet(deactivateKeepAwake("door"));
    };
  }, [on]);
}

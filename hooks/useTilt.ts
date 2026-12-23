import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import {
  Easing,
  SensorType,
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedSensor,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

export type Tilt = { x: SharedValue<number>; y: SharedValue<number> };

const SPRING = { damping: 22, stiffness: 130, mass: 0.6 };
/** Leaning the phone this far (as a part of gravity) turns an object all the way. */
const REACH = 0.42;

/**
 * How the phone is held, from -1 to 1: x is left and right, y is towards and away from you.
 * Around the way you hold it now, not around a phone lying flat on the table.
 *
 * Without a sensor (simulator, tablet on a stand) it sways slowly. With "reduce motion" it stays still.
 */
export function useTilt(active = true): Tilt {
  const focused = useIsFocused();
  const still = useReducedMotion();
  const on = active && focused && !still;

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const restY = useSharedValue<number | null>(null);
  const seen = useSharedValue(false);
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, { interval: 33 });

  useAnimatedReaction(
    () => sensor.value,
    (g) => {
      if (!on) return;
      const length = Math.hypot(g.x, g.y, g.z);
      if (length < 1) return;
      if (!seen.value) {
        seen.value = true;
        cancelAnimation(x);
        cancelAnimation(y);
      }
      const gx = g.x / length;
      const gy = g.y / length;
      // The resting position follows slowly, so lying down on the sofa becomes the new normal.
      restY.value = restY.value === null ? gy : restY.value + (gy - restY.value) * 0.015;
      x.value = withSpring(Math.max(-1, Math.min(1, gx / REACH)), SPRING);
      y.value = withSpring(Math.max(-1, Math.min(1, (gy - restY.value) / REACH)), SPRING);
    },
    [on],
  );

  useEffect(() => {
    if (!on) {
      cancelAnimation(x);
      cancelAnimation(y);
      x.set(withTiming(0, { duration: 300 }));
      y.set(withTiming(0, { duration: 300 }));
      return;
    }
    const sway = setTimeout(() => {
      if (seen.get()) return;
      const ease = Easing.inOut(Easing.sin);
      x.set(withSequence(withTiming(0.55, { duration: 1800, easing: ease }), withRepeat(withTiming(-0.55, { duration: 3600, easing: ease }), -1, true)));
      y.set(withRepeat(withTiming(0.4, { duration: 2700, easing: ease }), -1, true));
    }, 500);
    return () => clearTimeout(sway);
  }, [on, seen, x, y]);

  return { x, y };
}

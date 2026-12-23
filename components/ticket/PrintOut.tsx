import { ratio } from "@/assets/3d";
import { Picture } from "@/components/ui/Picture";
import { thud, tick } from "@/lib/haptics";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

/** The printer pushes the paper out in this many jerks, each one you can feel. */
const LINES = 7;
const JERK = { duration: 105, easing: Easing.out(Easing.quad) };
const PAUSE = 50;
/** How far down the slot is in the picture of the printer, and how wide. */
const SLOT = 0.85;
/** A pull this long, or a quick one, tears the ticket off. */
const PULL = 84;
const FLICK = 900;
/** The end of the paper that stays in the slot. */
export const GRIP = 20;

type Props = {
  /** Width of the printer. */
  width: number;
  ticketWidth: number;
  ticketHeight: number;
  /** Room below, for the ticket to fall through when it is torn off. */
  drop: number;
  children: ReactNode;
  onPrinted: () => void;
  onTorn: () => void;
};

/** The ticket comes out of the printer. Pull it off, or leave it hanging. */
export function PrintOut({ width, ticketWidth, ticketHeight, drop, children, onPrinted, onTorn }: Props) {
  const still = useReducedMotion();
  const height = width / ratio.printer;
  const slot = height * SLOT;

  const out = useSharedValue(still ? 1 : 0);
  const pullX = useSharedValue(0);
  const pullY = useSharedValue(0);
  const swing = useSharedValue(0);
  const torn = useSharedValue(false);

  useEffect(() => {
    if (still) {
      onPrinted();
      return;
    }
    const lines = Array.from({ length: LINES }, (_, i) => withDelay(PAUSE, withTiming((i + 1) / LINES, JERK)));
    out.set(withDelay(420, withSequence(...lines)));
    // It hangs from the slot, so it swings a little when the paper stops.
    swing.set(withDelay(420 + LINES * (JERK.duration + PAUSE), withSequence(withTiming(1, { duration: 90 }), withSpring(0, { damping: 5, stiffness: 90, mass: 0.7 }))));
    const done = setTimeout(onPrinted, 420 + LINES * (JERK.duration + PAUSE));
    return () => clearTimeout(done);
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useAnimatedReaction(
    () => Math.floor(out.value * LINES + 0.02),
    (line, before) => {
      if (before !== null && line > before && !still) scheduleOnRN(tick);
    },
  );

  const drag = usePanGesture({
    onUpdate: (e) => {
      if (torn.value || out.value < 1) return;
      // The paper gives a little, then holds.
      const down = Math.max(0, e.translationY);
      pullY.value = 28 * (1 - Math.exp(-down / 60));
      pullX.value = Math.max(-1, Math.min(1, e.translationX / 160));
    },
    onDeactivate: (e) => {
      if (torn.value || out.value < 1) return;
      if (e.translationY > PULL || (e.velocityY > FLICK && e.translationY > 16)) {
        torn.value = true;
        scheduleOnRN(thud);
        pullY.value = withTiming(drop, { duration: 300, easing: Easing.in(Easing.quad) }, () => scheduleOnRN(onTorn));
        return;
      }
      pullY.value = withSpring(0, { duration: 400, dampingRatio: 0.8 });
      pullX.value = withSpring(0, { duration: 500, dampingRatio: 0.5 });
    },
  });

  const paper = useAnimatedStyle(() => ({
    transform: [{ translateY: (out.value - 1) * (ticketHeight - GRIP + 8) - GRIP + pullY.value }, { rotate: `${swing.value * 1.1 - pullX.value * 3}deg` }],
  }));

  return (
    <View style={{ width, height: slot + ticketHeight - GRIP, alignItems: "center" }}>
      <Picture name="printer" width={width} />
      {/* The paper only exists below the slot. */}
      <View style={[styles.below, { top: slot, height: ticketHeight + drop, width: ticketWidth + 40 }]}>
        <GestureDetector gesture={drag}>
          <Animated.View style={[{ width: ticketWidth, height: ticketHeight, transformOrigin: "top" }, paper]}>{children}</Animated.View>
        </GestureDetector>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  below: { position: "absolute", overflow: "hidden", alignItems: "center" },
});

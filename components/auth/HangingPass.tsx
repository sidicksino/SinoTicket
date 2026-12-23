import { PASS_HEIGHT, PASS_STRAP, PassCard } from "@/components/PassCard";
import { useTilt } from "@/hooks/useTilt";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import type { Stage } from "./AccountPage";

/** Between the card and the clock. */
const ABOVE = 10;
/** Between the card and the sheet: at least this, and so much more when the card has its full size. */
const BELOW = 14;
const LOOSE = 18;
/** The back button takes this much on the left, and as much again is left free on the right. */
const BUTTON = { width: 78, height: 62 };
/** The strap is held this far above the page. */
const HELD = 140;
/** How it hangs when nothing moves, in degrees. */
const LEAN = -1.6;
const sine = (degrees: number) => {
  "worklet";
  return Math.sin((degrees * Math.PI) / 180);
};

type Props = {
  stage: Stage;
  name: string;
  email: string;
  photo?: string | null;
  /** You have just seen it on the page before, so it does not come in again. */
  there?: boolean;
  /** You are let in, and it swings. */
  done?: boolean;
};

/** Your own pass above a form: what you write there is printed on it. */
export function HangingPass({ stage, name, email, photo, there, done }: Props) {
  const { t } = useTranslation();
  const tilt = useTilt();
  const still = useReducedMotion();
  const { width: page, top, edge } = stage;

  // As large as the page allows while nobody types, but never so small that you see where the strap ends.
  const [width] = useState(() => Math.max(Math.min(page - 68, 560), (stage.rest - BELOW - LOOSE) / (PASS_HEIGHT + PASS_STRAP)));
  const height = width * PASS_HEIGHT;

  const [ready, setReady] = useState(false);
  const down = useSharedValue(still || there ? 1 : 0);
  const swing = useSharedValue(still || there ? 0 : 5);
  useEffect(() => {
    if (!ready) return;
    down.set(withSpring(1, { damping: 18, stiffness: 150, mass: 0.8 }));
    swing.set(withSpring(0, { damping: 6, stiffness: 70, mass: 0.9 }));
  }, [ready, down, swing]);
  useEffect(() => {
    if (done) swing.set(withSequence(withTiming(-4, { duration: 130 }), withSpring(0, { damping: 6, stiffness: 110, mass: 0.8 })));
  }, [done, swing]);

  const hanging = useAnimatedStyle(() => {
    const room = edge.value - top - BELOW;
    const free = (room - ABOVE) / (height + LOOSE);
    const beside = (page - 2 * BUTTON.width) / width;
    const under = (room - BUTTON.height) / (height + LOOSE);
    const scale = Math.max(0.3, Math.min(1, free, Math.max(beside, under)));
    const middle = edge.value - BELOW - (LOOSE + height / 2) * scale - (1 - down.value) * (edge.value + 40);
    const lean = LEAN - tilt.x.value * 2 + swing.value;
    return {
      transform: [
        // At rest the card hangs in the middle of the page. Only its strap comes from the side.
        { translateX: (sine(LEAN) - sine(lean)) * (Math.max(0, middle) + HELD) },
        { translateY: middle - height / 2 + tilt.y.value * 2 },
        { rotate: `${lean}deg` },
        { scale },
      ],
    };
  });

  return (
    <Animated.View style={[styles.pass, { left: (page - width) / 2 }, hanging]}>
      <PassCard name={name} email={email} photo={photo} blank={{ name: t("auth.passName"), email: t("auth.emailPlaceholder") }} width={width} onReady={() => setReady(true)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pass: { position: "absolute", top: 0 },
});

import { body, ratio, type PictureName } from "@/assets/3d";
import { Picture } from "@/components/ui/Picture";
import { useTilt, type Tilt } from "@/hooks/useTilt";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import type { Stage } from "./AccountPage";

/** From back to front. `x` and `y` are counted in ticket widths, `y` down from the highest ticket. `near` says how much it follows the phone. */
const FAN = [
  { name: "ticket-concert", x: -0.24, y: 0.138, angle: -13, near: 2 },
  { name: "ticket-match", x: 0.05, y: 0.032, angle: -3.5, near: 5 },
  { name: "ticket-festival", x: 0.33, y: 0, angle: 6, near: 8 },
] as const satisfies readonly { name: PictureName; x: number; y: number; angle: number; near: number }[];

/** Below this much of its height the print of a ticket ends, so that part stays in the pocket. */
const PRINTED = 0.8;
/** Room for the back button above the tickets. */
const CLEAR = 38;

type TicketProps = (typeof FAN)[number] & { index: number; size: number; stage: Stage; tilt: Tilt; out: boolean; hop: SharedValue<number>; onReady: () => void };

function Ticket({ name, x, y, angle, near, index, size, stage, tilt, out, hop, onReady }: TicketProps) {
  const still = useReducedMotion();
  const own = body[name];
  const width = size / (own.right - own.left);
  const height = width / ratio[name];
  const tall = height * (own.bottom - own.top);
  const above = height * own.top;
  const { edge, top } = stage;

  const risen = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (out) risen.set(withDelay(index * 55, withSpring(1, { damping: 17, stiffness: 170, mass: 0.8 })));
  }, [out, index, risen]);

  const pose = useAnimatedStyle(() => {
    const shown = Math.min(tall * PRINTED, edge.value - top - CLEAR);
    // With less room the tickets go down into the pocket and the fan closes a little.
    const open = 0.74 + 0.26 * Math.max(0, Math.min(1, (shown / tall - 0.35) / (PRINTED - 0.35)));
    const lean = tilt.x.value * near;
    return {
      transform: [
        { translateX: x * size * open + lean },
        { translateY: edge.value - shown + y * size - above + (1 - risen.value) * (shown + 60) + tilt.y.value * near * 0.5 - hop.value * (12 + near) },
        { rotate: `${angle * open + lean * 0.16}deg` },
      ],
    };
  });

  return (
    <Animated.View style={[styles.ticket, { left: (stage.width - width) / 2, width, height }, pose]}>
      <Picture name={name} width={width} onReady={onReady} />
    </Animated.View>
  );
}

/** Your tickets are waiting: three of them stick out of the sheet as out of a pocket. When you are let in, they jump. */
export function Tickets({ stage, done }: { stage: Stage; done: boolean }) {
  const tilt = useTilt();
  const [ready, setReady] = useState(0);
  const count = useCallback(() => setReady((n) => n + 1), []);
  const size = Math.min(stage.width * 0.47, stage.rest * 0.62);

  const hop = useSharedValue(0);
  useEffect(() => {
    if (done) hop.set(withSequence(withTiming(1, { duration: 130 }), withSpring(0, { damping: 11, stiffness: 260, mass: 0.6 })));
  }, [done, hop]);

  return FAN.map((ticket, i) => <Ticket key={ticket.name} {...ticket} index={i} size={size} stage={stage} tilt={tilt} out={ready >= FAN.length} hop={hop} onReady={count} />);
}

const styles = StyleSheet.create({
  ticket: { position: "absolute", top: 0, transformOrigin: ["50%", "95%", 0] },
});

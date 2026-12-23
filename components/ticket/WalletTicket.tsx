import { Press } from "@/components/ui/Press";
import type { Tilt } from "@/hooks/useTilt";
import { sectionOf, type MyTicket } from "@/lib/events";
import { ticketPath } from "@/theme/ticketPath";
import { Canvas, Group, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ViewInstance } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, type SharedValue } from "react-native-reanimated";
import { TicketBack } from "./TicketBack";
import { STUB, TicketFront } from "./TicketFront";

/** How far a ticket turns away while it waits beside the one you are looking at. */
const TURN = 16;
/** How far it leans when you tilt the phone. */
const LEAN = 7;

/** Light that slides over the paper as you tilt the phone. A screenshot can't do that. */
function Light({ width, height, tilt }: { width: number; height: number; tilt: Tilt }) {
  const move = useDerivedValue(() => [{ translateX: tilt.x.value * width * 0.85 + tilt.y.value * width * 0.3 }]);
  return (
    <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Group clip={ticketPath({ width, height, split: height - STUB, upright: true, corner: 20, bite: 11, hole: 5.2 })}>
        <Group transform={move}>
          <Rect x={-width} y={0} width={width * 3} height={height}>
            <LinearGradient
              start={vec(width * 0.12, height * 0.28)}
              end={vec(width * 0.88, height * 0.72)}
              colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.3)", "rgba(255,255,255,0)"]}
            />
          </Rect>
        </Group>
      </Group>
    </Canvas>
  );
}

type Props = {
  ticket: MyTicket;
  index: number;
  width: number;
  height: number;
  /** Distance from one ticket to the next. */
  step: number;
  /** How far the row has been pushed. */
  x: SharedValue<number>;
  /** 0: the poster. 1: the code. */
  side: SharedValue<number>;
  tilt: Tilt;
  code: boolean;
  onPress: () => void;
  /** The back, to make a picture of it. */
  back?: Ref<ViewInstance>;
};

/** One of your tickets. It leans with the phone, and turns over to show the code for the door. */
export function WalletTicket({ ticket, index, width, height, step, x, side, tilt, code, onPress, back }: Props) {
  const { t } = useTranslation();
  const still = useReducedMotion();
  // -1: waiting on the right. 0: in your hand. 1: gone past on the left.
  const place = useDerivedValue(() => Math.max(-1, Math.min(1, x.value / step - index)));

  const leaf = useAnimatedStyle(() =>
    still
      ? {}
      : {
          transformOrigin: [place.value < 0 ? 0 : width, height / 2, 0],
          transform: [{ perspective: 900 }, { rotateY: `${place.value * -TURN}deg` }, { scale: 1 - Math.abs(place.value) * 0.05 }],
        },
  );
  const face = useAnimatedStyle(() => {
    if (still) return { opacity: 1 - side.value };
    // The code is held still: it has to be read.
    const lean = (1 - side.value) * (1 - Math.abs(place.value)) * LEAN;
    return {
      opacity: side.value < 0.5 ? 1 : 0,
      transform: [
        { perspective: 1000 },
        { rotateX: `${tilt.y.value * -lean}deg` },
        { rotateY: `${side.value * 180 + tilt.x.value * lean}deg` },
        { scale: 1 - Math.sin(Math.PI * side.value) * 0.06 },
      ],
    };
  });
  const reverse = useAnimatedStyle(() => {
    if (still) return { opacity: side.value };
    return {
      opacity: side.value < 0.5 ? 0 : 1,
      transform: [{ perspective: 1000 }, { rotateY: `${side.value * 180 - 180}deg` }, { scale: 1 - Math.sin(Math.PI * side.value) * 0.06 }],
    };
  });

  const event = ticket.event_id;
  if (!event) return null;
  const section = sectionOf(ticket, t);
  const seat = String(ticket.seat_id?.number ?? "–");
  const words = { title: event.title, seat };

  return (
    <Animated.View style={[{ width, height }, leaf]}>
      <Press
        give={0.98}
        onPress={onPress}
        accessibilityLabel={code ? t("wallet.code", words) : t("wallet.ticket", words)}
        accessibilityHint={code ? t("wallet.flipBack") : t("wallet.flip")}
        style={{ width, height }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, face]}>
          <TicketFront event={event} section={section} seat={seat} width={width} height={height} />
          {!still && <Light width={width} height={height} tilt={tilt} />}
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, reverse]}>
          <View ref={back} collapsable={false}>
            <TicketBack event={event} section={section} seat={seat} code={ticket.qr_code} used={ticket.status === "Used"} width={width} height={height} />
          </View>
        </Animated.View>
      </Press>
    </Animated.View>
  );
}

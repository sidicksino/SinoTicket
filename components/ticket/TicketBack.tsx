import { PosterTitle } from "@/components/ui/PosterTitle";
import { good } from "@/lib/haptics";
import { INK, paperOf } from "@/theme/tokens";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { LINE, PAD, STUB, Seat, When, type TicketEvent } from "./TicketFront";
import { TicketSheet } from "./TicketSheet";

type Props = {
  event: TicketEvent;
  section: string;
  seat: string;
  code: string;
  /** The door has let you in. */
  used?: boolean;
  width: number;
  height: number;
};

/** The word that comes down on the code the moment it is scanned. */
export function Stamp({ width, on }: { width: number; on: boolean }) {
  const { t } = useTranslation();
  const still = useReducedMotion();
  // One that was there from the start is simply there.
  const [old] = useState(on);
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    if (!on || old) return;
    good();
    p.set(withTiming(1, { duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
  }, [on, old, p]);
  const down = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 2),
    transform: [{ rotate: "-9deg" }, { scale: still ? 1 : 1.5 - p.value * 0.5 }],
  }));
  if (!on) return null;
  return (
    <Animated.View style={[styles.stamp, down]}>
      <PosterTitle width={width} maxLines={2} maxHeight={width * 0.5} color={INK} header={false}>
        {t("wallet.used")}
      </PosterTitle>
    </Animated.View>
  );
}

/** The back of a ticket: the code for the door, large and black on white, with everything the staff may ask. */
export function TicketBack({ event, section, seat, code, used = false, width, height }: Props) {
  const block = width - PAD * 2;
  const room = height - STUB - PAD - LINE - 12;
  const panel = Math.floor(Math.min(block, room - 62));
  // The white around the code is part of it: scanners need four modules on every side.
  const margin = Math.round(panel * 0.075);

  return (
    <TicketSheet width={width} height={height} stub={STUB} paper={paperOf(event.category)} foot={<Seat section={section} seat={seat} width={width} />}>
      <View style={{ height: PAD }} />
      <When date={event.date} />
      <View style={[styles.panel, { width: panel, height: panel }]}>
        <View style={{ opacity: used ? 0.12 : 1 }}>
          <QRCode value={code} size={panel - margin * 2} color={INK} backgroundColor="#FFFFFF" ecl="M" />
        </View>
        <View style={styles.over}>
          <Stamp width={panel * 0.72} on={used} />
        </View>
      </View>
      <PosterTitle width={block} maxLines={2} maxHeight={room - panel - 30} maxCap={34} header={false} style={{ marginTop: 14, marginLeft: PAD }}>
        {event.title}
      </PosterTitle>
    </TicketSheet>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: 12, alignSelf: "center", borderRadius: 14, borderCurve: "continuous", backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  over: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  stamp: { borderWidth: 5, borderColor: INK, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13 },
});

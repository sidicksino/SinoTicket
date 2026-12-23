import { Icon } from "@/components/ui/Icon";
import { Press } from "@/components/ui/Press";
import { Txt } from "@/components/ui/Txt";
import { whenLabel, type MyTicket } from "@/lib/events";
import { time } from "@/lib/format";
import { INK, paperOf, papers, stubOf } from "@/theme/tokens";
import { ticketPath } from "@/theme/ticketPath";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const HEIGHT = 76;
const STUB = 74;

/** The next event you have a ticket for. It is a ticket, and it leads to the code for the door. */
export function NextEvent({ ticket, width }: { ticket: MyTicket; width: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const event = ticket.event_id;
  if (!event) return null;
  const paper = paperOf(event.category);
  const shape = { width, height: HEIGHT, split: width - STUB, corner: 16, bite: 9, hole: 4.6 };
  const when = `${whenLabel(event.date, t)}, ${time(event.date)}`;
  return (
    <Press onPress={() => router.navigate({ pathname: "/ticket", params: { event: event._id } })} accessibilityLabel={`${t("home.nextTicket")}: ${event.title}, ${when}`} style={{ width, height: HEIGHT }}>
      <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Path d={ticketPath({ ...shape, part: "main" })} fill={papers[paper]} />
        <Path d={ticketPath({ ...shape, part: "stub" })} fill={papers[stubOf(paper)]} />
      </Svg>
      <View style={styles.text}>
        <Txt weight="bold" color={INK} numberOfLines={1} maxFontSizeMultiplier={1.15}>
          {event.title}
        </Txt>
        <Txt size="small" weight="medium" color={INK} numberOfLines={1} maxFontSizeMultiplier={1.15}>
          {when}
        </Txt>
      </View>
      <View style={styles.stub}>
        <Icon name="qr" size={26} color={INK} />
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  text: { position: "absolute", left: 22, right: STUB + 14, top: 0, bottom: 0, justifyContent: "center", gap: 1 },
  stub: { position: "absolute", right: 0, width: STUB, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", paddingRight: 2 },
});

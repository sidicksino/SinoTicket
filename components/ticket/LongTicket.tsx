import { PosterText, PosterTitle } from "@/components/ui/PosterTitle";
import { Ink, usePrint } from "@/components/ui/Print";
import { Txt } from "@/components/ui/Txt";
import { OnPaper } from "@/context/ThemeContext";
import { posterDay, time } from "@/lib/format";
import { INK, paperOf, papers, stubOf } from "@/theme/tokens";
import { ticketPath } from "@/theme/ticketPath";
import { Canvas, Fill, Group, LinearGradient, Path, Rect, vec } from "@shopify/react-native-skia";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ViewInstance } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Stamp } from "./TicketBack";
import { Fact, type TicketEvent } from "./TicketFront";

/** Three times as long as it is high, like a ticket from a box office. */
const WIDTH = 960;
const HEIGHT = 320;
const STUB = 268;
const MAIN = WIDTH - STUB;
const PAD = 30;
const ART = 300;
const WORDS = MAIN - PAD - ART + 10;
const PANEL = 216;
/** The white around the code is part of it: scanners need four modules on every side. */
const MARGIN = 17;

type Props = { event: TicketEvent; section: string; seat: string; code: string; used?: boolean; ref?: Ref<ViewInstance> };

/** The ticket as it is saved to your photos: lying down, with the poster on the left and the code on the stub. */
export function LongTicket({ event, section, seat, code, used = false, ref }: Props) {
  const { t } = useTranslation();
  const print = usePrint({ uri: event.imageUrl, category: event.category, seed: event._id });
  const paper = paperOf(event.category);
  const shape = { width: WIDTH, height: HEIGHT, split: MAIN, corner: 24, bite: 15, hole: 6.5 };

  return (
    <View ref={ref} collapsable={false} style={styles.ticket}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group clip={ticketPath({ ...shape, part: "main" })}>
          <Fill color={papers[paper]} />
          <Group transform={[{ translateX: MAIN - ART }]}>
            <Ink print={print} width={ART + 8} height={HEIGHT} />
            {/* It starts out of the paper, next to the words. */}
            <Rect x={-1} y={0} width={90} height={HEIGHT}>
              <LinearGradient start={vec(0, 0)} end={vec(89, 0)} colors={[papers[paper], `${papers[paper]}00`]} />
            </Rect>
          </Group>
        </Group>
        <Path path={ticketPath({ ...shape, part: "stub" })} color={papers[stubOf(paper)]} />
      </Canvas>
      <OnPaper paper={paper}>
        <View style={styles.words}>
          <Txt size="title" weight="bold" allowFontScaling={false}>
            {posterDay(event.date)}, {time(event.date)}
          </Txt>
          <View style={styles.title}>
            <PosterTitle width={WORDS} maxHeight={122} maxLines={3} header={false}>
              {event.title}
            </PosterTitle>
          </View>
          <Txt size="lead" weight="bold" allowFontScaling={false} numberOfLines={1}>
            {event.venue_id?.name ?? t("when.venueSoon")}
          </Txt>
          <View style={styles.facts}>
            <Fact name={t("wallet.section")} value={section} width={WORDS * 0.62} />
            <Fact name={t("wallet.seat", { count: 1 })} value={seat} width={WORDS * 0.3} />
          </View>
        </View>
      </OnPaper>
      <OnPaper paper={stubOf(paper)}>
        <View style={styles.stub}>
          <View style={styles.panel}>
            <View style={{ opacity: used ? 0.12 : 1 }}>
              <QRCode value={code} size={PANEL - MARGIN * 2} color={INK} backgroundColor="#FFFFFF" ecl="M" />
            </View>
            <View style={styles.over}>
              <Stamp width={PANEL * 0.72} on={used} />
            </View>
          </View>
          <PosterText cap={20} cut={105}>
            SinoTicket
          </PosterText>
        </View>
      </OnPaper>
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { width: WIDTH, height: HEIGHT },
  words: { position: "absolute", left: PAD, top: 0, width: WORDS, height: HEIGHT, paddingVertical: 26 },
  title: { flex: 1, justifyContent: "center" },
  facts: { flexDirection: "row", justifyContent: "space-between", marginTop: 16 },
  stub: { position: "absolute", left: MAIN, top: 0, width: STUB, height: HEIGHT, alignItems: "center", justifyContent: "center", gap: 18 },
  panel: { width: PANEL, height: PANEL, borderRadius: 16, borderCurve: "continuous", backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  over: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
});

import { PosterText, PosterTitle } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Ink, usePrint } from "@/components/ui/Print";
import { Txt } from "@/components/ui/Txt";
import { OnPaper, useTheme } from "@/context/ThemeContext";
import { sectionOf, type Memory } from "@/lib/events";
import { longDay, seatList, seatsOnStub, shortDate } from "@/lib/format";
import { fitLine } from "@/theme/poster";
import { ticketPath } from "@/theme/ticketPath";
import { paperOf, papers } from "@/theme/tokens";
import { Canvas, Fill, Group, LinearGradient, Path, Rect, vec } from "@shopify/react-native-skia";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

const TORN = 144;
/** One that was not used takes less room: this page is about where you were. */
const WHOLE = 108;
const PAD = 18;
/** The printed picture beside the words. */
const ART = 122;
const STUB = 78;
/** Kept in a box, not in a file: none of them lies quite straight. */
const LEAN = ["-0.7deg", "0.5deg", "-0.3deg", "0.8deg"];

function Picture({ event, width, paper }: { event: NonNullable<Memory["event"]>; width: number; paper: string }) {
  const print = usePrint({ uri: event.imageUrl, category: event.category, seed: event._id });
  return (
    <Group transform={[{ translateX: width - ART }]}>
      <Ink print={print} width={ART} height={TORN} />
      {/* It starts out of the paper, next to the words. */}
      <Rect x={-1} y={0} width={30} height={TORN}>
        <LinearGradient start={vec(0, 0)} end={vec(29, 0)} colors={[paper, `${paper}00`]} />
      </Rect>
    </Group>
  );
}

/** Used: torn at the door, on the paper of the event. Never used: still whole, and the colour is gone. */
export function KeptTicket({ memory, width, index }: { memory: Memory; width: number; index: number }) {
  const { c } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { event, outcome, tickets } = memory;
  const torn = outcome === "used";
  const paper = paperOf(event?.category);
  const height = torn ? TORN : WHOLE;
  const shape = { width, height, corner: 16, bite: 9, hole: 4.6 };

  const sections = new Map<string, number[]>();
  for (const ticket of tickets) {
    const name = sectionOf(ticket, t);
    sections.set(name, [...(sections.get(name) ?? []), ...(ticket.seat_id ? [ticket.seat_id.number] : [])]);
  }
  const places = [...sections].map(([name, numbers]) => (numbers.length ? `${name}, ${t("history.seat", { count: numbers.length, numbers: seatList(numbers) })}` : name)).join(" · ");
  const title = event?.title ?? t("history.gone");
  const words = width - PAD - 14 - (torn ? ART : STUB);
  const ink = torn ? undefined : c.soft;
  const numbers = [...sections.values()].flat();
  const seat = seatsOnStub(seatList(numbers), numbers.length);

  const text = (
    <View style={[styles.words, { width: words, height }]}>
      <Txt size="small" weight="bold" color={ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {torn ? shortDate(memory.date) : `${t(`history.${outcome}`)} · ${shortDate(memory.date)}`}
      </Txt>
      <View style={styles.title}>
        <PosterTitle width={words} maxHeight={torn ? 52 : 34} maxLines={2} maxCap={torn ? 32 : 24} header={false} color={ink}>
          {title}
        </PosterTitle>
      </View>
      <View>
        {event?.venue_id?.name ? (
          <Txt size="caption" weight="semi" color={ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {event.venue_id.name}
          </Txt>
        ) : null}
        {torn && (
          <Txt size="caption" weight="semi" numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {places}
          </Txt>
        )}
      </View>
    </View>
  );

  return (
    <View style={{ transform: [{ rotate: LEAN[index % LEAN.length] }] }}>
      <Press
        give={0.985}
        disabled={!event}
        onPress={() => event && router.push({ pathname: "/event/[id]", params: { id: event._id } })}
        accessibilityLabel={[title, t(`history.${outcome}`), longDay(memory.date), event?.venue_id?.name, places].filter(Boolean).join(", ")}
        style={{ width, height }}
      >
        <Canvas style={StyleSheet.absoluteFill}>
          {torn ? (
            <Group clip={ticketPath({ ...shape, width: width + STUB, split: width - 3, part: "main", torn: true })}>
              <Fill color={papers[paper]} />
              {event && <Picture event={event} width={width} paper={papers[paper]} />}
            </Group>
          ) : (
            <Path path={ticketPath({ ...shape, split: width - STUB })} fillType="evenOdd" color={c.hollow} />
          )}
        </Canvas>
        {torn ? <OnPaper paper={paper}>{text}</OnPaper> : text}
        {!torn && seat ? (
          <View style={[styles.seat, { height }]}>
            <Txt size="caption" weight="semi" tone="soft" maxFontSizeMultiplier={1.1}>
              {t("wallet.seat", { count: numbers.length })}
            </Txt>
            <PosterText {...fitLine(seat, 22, STUB - 30)} color={c.soft}>
              {seat}
            </PosterText>
          </View>
        ) : null}
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { marginLeft: PAD, paddingVertical: 15, justifyContent: "space-between" },
  title: { flex: 1, justifyContent: "center" },
  seat: { position: "absolute", right: 0, top: 0, width: STUB, gap: 6, alignItems: "center", justifyContent: "center", paddingRight: 6 },
});

import { PosterText, PosterTitle } from "@/components/ui/PosterTitle";
import { Txt } from "@/components/ui/Txt";
import { posterDay, time } from "@/lib/format";
import { fitLine, layoutPoster } from "@/theme/poster";
import { paperOf } from "@/theme/tokens";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { TicketSheet } from "./TicketSheet";

export type TicketEvent = {
  _id: string;
  title: string;
  category: string;
  date: string;
  imageUrl?: string | null;
  venue_id?: { name: string } | null;
};

type Props = {
  event: TicketEvent;
  /** Section, or the kind of ticket. */
  section: string;
  /** One number, or several in short: 7–9, ×6. */
  seat: string;
  /** How many seats that is. */
  seats?: number;
  width: number;
  height: number;
  /** Extra paper at the top, where a printer still holds it. */
  lead?: number;
};

export const PAD = 20;
export const STUB = 96;
/** The line at the top with the day and the time. */
export const LINE = 21;
/** Height of the letters on the stub. */
const CAP = 26;

/** Words over a value, both in the ink of the ticket. */
export function Fact({ name, value, width, align = "left" }: { name: string; value: string; width: number; align?: "left" | "right" }) {
  const letters = fitLine(value, CAP, width);
  return (
    <View accessible accessibilityLabel={`${name}: ${value}`} style={{ width, gap: 7, alignItems: align === "left" ? "flex-start" : "flex-end" }}>
      <Txt size="caption" weight="semi" maxFontSizeMultiplier={1.1}>
        {name}
      </Txt>
      {/* Letters of any height stand on the same line. */}
      <View style={{ height: CAP, justifyContent: "flex-end" }}>
        <PosterText {...letters}>{value}</PosterText>
      </View>
    </View>
  );
}

/** What is printed on the stub, on both sides of a ticket. */
export function Seat({ section, seat, seats = 1, width }: { section: string; seat: string; seats?: number; width: number }) {
  const { t } = useTranslation();
  const block = width - PAD * 2;
  return (
    <View style={styles.foot}>
      <Fact name={t("wallet.section")} value={section} width={block * 0.56} />
      <Fact name={t("wallet.seat", { count: seats })} value={seat} width={block * 0.38} align="right" />
    </View>
  );
}

/** Day and time, at the top of both sides. */
export function When({ date }: { date: string }) {
  return (
    <View style={styles.line}>
      <Txt size="small" weight="bold" maxFontSizeMultiplier={1.1}>
        {posterDay(date)}
      </Txt>
      <Txt size="small" weight="bold" maxFontSizeMultiplier={1.1}>
        {time(date)}
      </Txt>
    </View>
  );
}

/** The front of a ticket: the poster of the event, with your seat on the stub. */
export function TicketFront({ event, section, seat, seats, width, height, lead = 0 }: Props) {
  const { t } = useTranslation();
  const block = width - PAD * 2;
  const title = { maxHeight: (height - STUB - lead) * 0.36, maxLines: 4 };
  const top = lead + PAD + LINE + 12 + layoutPoster(event.title, block, title).height + 10 + LINE;
  const venue = event.venue_id?.name ?? t("when.venueSoon");

  return (
    <TicketSheet
      width={width}
      height={height}
      stub={STUB}
      paper={paperOf(event.category)}
      picture={{ uri: event.imageUrl, category: event.category, seed: event._id, top: top + 4 }}
      foot={<Seat section={section} seat={seat} seats={seats} width={width} />}
    >
      <View style={{ height: PAD + lead }} />
      <When date={event.date} />
      <PosterTitle width={block} {...title} style={{ marginTop: 12, marginLeft: PAD }}>
        {event.title}
      </PosterTitle>
      <Txt size="small" weight="bold" numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ marginTop: 10, marginHorizontal: PAD }}>
        {venue}
      </Txt>
    </TicketSheet>
  );
}

const styles = StyleSheet.create({
  line: { marginHorizontal: PAD, height: LINE, flexDirection: "row", justifyContent: "space-between" },
  foot: { flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: PAD },
});

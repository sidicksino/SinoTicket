import { Icon } from "@/components/ui/Icon";
import { PosterText } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Txt } from "@/components/ui/Txt";
import { priceLabel, type EventItem } from "@/lib/events";
import { dayNumber, longDay, month, time } from "@/lib/format";
import { INK, paperOf, papers } from "@/theme/tokens";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

/** The day, on the paper of the event. Works as a calendar leaf and tells the kind of event by its colour. */
export function DateLeaf({ date, category, size = 60 }: { date: string; category?: string | null; size?: number }) {
  return (
    <View style={[styles.leaf, { width: size, height: size * 1.14, backgroundColor: papers[paperOf(category)] }]}>
      <PosterText cap={size * 0.35} cut={95} color={INK} label="">
        {dayNumber(date)}
      </PosterText>
      <Txt size="caption" weight="bold" color={INK} allowFontScaling={false}>
        {month(date)}
      </Txt>
    </View>
  );
}

type Props = {
  event: EventItem;
  /** Chooses the event instead of opening its page. What it costs does not matter then. */
  onChoose?: () => void;
  chosen?: boolean;
};

/** An event in a list: when, what, where, how much. */
export function EventRow({ event, onChoose, chosen }: Props) {
  const router = useRouter();
  const { t } = useTranslation();
  const price = onChoose ? "" : priceLabel(event, t);
  const place = event.venue_id?.name ?? t("when.venueSoon");
  return (
    <Press
      give={0.985}
      onPress={onChoose ?? (() => router.push({ pathname: "/event/[id]", params: { id: event._id } }))}
      accessibilityState={onChoose && { selected: !!chosen }}
      accessibilityLabel={[event.title, longDay(event.date), time(event.date), place, price].filter(Boolean).join(", ")}
      style={styles.row}
    >
      <DateLeaf date={event.date} category={event.category} />
      <View style={styles.text}>
        <Txt weight="semi" numberOfLines={2}>
          {event.title}
        </Txt>
        <Txt size="small" tone="soft" numberOfLines={1}>
          {`${time(event.date)} · ${place}`}
        </Txt>
        {price ? (
          <Txt size="small" weight="semi">
            {price}
          </Txt>
        ) : null}
      </View>
      {chosen && <Icon name="check" size={22} weight={3} />}
    </Press>
  );
}

const styles = StyleSheet.create({
  leaf: { borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center", gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 9 },
  text: { flex: 1, gap: 1 },
});

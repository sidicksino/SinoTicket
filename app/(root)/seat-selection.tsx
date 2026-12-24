import LoadingScreen from "@/components/LoadingScreen";
import { ACROSS, Row, packSeats, rowHeight, type SeatSpot, type SeatState } from "@/components/seats/Row";
import { Stage, stageHeight } from "@/components/seats/Stage";
import { Holes } from "@/components/ui/Holes";
import type { IconName } from "@/components/ui/Icon";
import { Picture } from "@/components/ui/Picture";
import { Press } from "@/components/ui/Press";
import { Screen, TopBar } from "@/components/ui/Screen";
import { Failed, Note, Nothing } from "@/components/ui/States";
import { TicketButton } from "@/components/ui/TicketButton";
import { Txt } from "@/components/ui/Txt";
import { useEvent } from "@/hooks/useEvent";
import { useOnline } from "@/context/OnlineContext";
import { MOST_SEATS, refusalOf } from "@/convex/rules";
import { api, useApiMutation, useLiveQuery } from "@/lib/convex";
import { seatsLeft } from "@/lib/events";
import { seatList, shortMoney } from "@/lib/format";
import { tick, wrong } from "@/lib/haptics";
import { GUTTER, INK, house, paperOf, papers, type Paper } from "@/theme/tokens";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Seats shown at a time. A stand in a stadium has thousands. */
const BLOCK = 400;
/** Letters that fit beside the price. A longer list of seats is given as their number. */
const LONG = 18;

/** Several seats can be refused for several reasons. The first of these is the one worth telling. */
const WORST = ["closed", "taken", "tooMany", "soldOut", "notOnSale"] as const;

type Notice = { icon: IconName; text: string };

export default function SeatSelection() {
  const { event_id, category_id } = useLocalSearchParams<{ event_id: string; category_id: string }>();
  const { event, loading } = useEvent(event_id);
  const kind = event?.ticket_categories.find((k) => k.category_id === category_id);

  if (!event || !kind?.section_id) {
    if (!event && loading) return <LoadingScreen />;
    return (
      <Screen house>
        <TopBar />
        <Failed />
      </Screen>
    );
  }
  return (
    <Screen house>
      <TopBar title={kind.name} />
      <Room eventId={event._id} title={event.title} paper={paperOf(event.category)} kindId={kind.category_id} sectionId={kind.section_id} price={kind.price} left={seatsLeft(kind)} />
    </Screen>
  );
}

type RoomProps = { eventId: string; title: string; paper: Paper; kindId: string; sectionId: string; price: number; left: number };

function Room({ eventId, title, paper, kindId, sectionId, price, left }: RoomProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const online = useOnline();
  const reserve = useApiMutation(api.reservations.reserve);
  const cancel = useApiMutation(api.reservations.cancel);

  const [block, setBlock] = useState(1);
  // Live: seats change under your eyes as other people hold or buy them.
  const { data, loading, error } = useLiveQuery(api.seats.list, { section_id: sectionId, event_id: eventId, page: block, limit: BLOCK });
  const { data: cart } = useLiveQuery(api.reservations.mine, {}, { authenticated: true });

  /** Seats tapped here, by id with their number, so they survive a change of block. */
  const [picked, setPicked] = useState<Record<string, number>>({});
  /** Holds being given back: free again before the server says so. */
  const [released, setReleased] = useState<string[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  const seats = data?.seats ?? [];
  const status = new Map(seats.map((s) => [s._id as string, s.status]));
  const kept = (cart?.reservations ?? []).filter((r) => r.event_id?._id === eventId && !released.includes(r.seat_id?._id ?? ""));
  const holds = new Map(kept.filter((r) => r.seat_id?.section_id === sectionId).map((r) => [r.seat_id!._id as string, r]));
  // The limit is for the whole event, so seats you hold in another section count too.
  const most = Math.min(MOST_SEATS - (kept.length - holds.size), left);

  // A seat you had tapped may be gone the next moment. You are told, and it leaves your choice.
  const taken = Object.keys(picked).filter((id) => !holds.has(id) && !busy && status.has(id) && status.get(id) !== "available");
  const mine = new Map<string, number>([...holds].map(([id, r]) => [id, r.seat_id!.number]));
  for (const [id, number] of Object.entries(picked)) if (!taken.includes(id)) mine.set(id, number);
  const list = [...mine].sort((a, b) => a[1] - b[1]);
  const numbers = seatList(list.map(([, n]) => n));
  const chosen = !list.length ? t("seats.hint") : numbers.length > LONG ? t("seats.count", { count: list.length }) : t("seats.chosen", { count: list.length, numbers });

  // Held seats come from the server. What was only tapped is forgotten once you come back from paying.
  useFocusEffect(useCallback(() => setPicked((p) => (Object.keys(p).length ? {} : p)), []));

  const lostKey = taken.join();
  useEffect(() => {
    if (lostKey) wrong();
  }, [lostKey]);
  const shown: Notice | null = taken.length
    ? { icon: "alert", text: t("seats.gone", { count: taken.length, numbers: seatList(taken.map((id) => picked[id])) }) }
    : notice ?? (online || error ? null : { icon: "offline", text: t("seats.offline") });

  const toggle = (id: string) => {
    if (busy) return;
    setNotice(null);
    const rest = Object.fromEntries(Object.entries(picked).filter(([p]) => p !== id && !taken.includes(p)));
    const hold = holds.get(id);
    if (mine.has(id)) {
      tick();
      setPicked(rest);
      if (hold) {
        const back = () => setReleased((ids) => ids.filter((i) => i !== id));
        setReleased((ids) => [...ids, id]);
        cancel({ reservation_ids: [hold._id] }).then(back, back);
      }
      return;
    }
    const number = seats.find((s) => s._id === id)?.number;
    if (number === undefined) return;
    if (list.length >= most) {
      wrong();
      setPicked(rest);
      setNotice({ icon: "info", text: most < left ? t("seats.tooMany", { most: MOST_SEATS }) : left ? t("seats.few", { count: left }) : t("seats.soldOut") });
      return;
    }
    tick();
    setPicked({ ...rest, [id]: number });
  };
  // The rows get one function that never changes, so a tap redraws a single row.
  const latest = useRef(toggle);
  useEffect(() => {
    latest.current = toggle;
  });
  const press = useCallback((id: string) => latest.current(id), []);

  const hold = async () => {
    setBusy(true);
    setNotice(null);
    const results = await Promise.allSettled(list.map(([id]) => reserve({ event_id: eventId as any, seat_id: id as any, category_id: kindId })));
    setBusy(false);
    const refusals = results.map((r) => (r.status === "rejected" ? refusalOf(r.reason?.message) : undefined));
    const why = WORST.find((w) => refusals.includes(w));
    if (why) {
      wrong();
      const refused = list.filter((_, i) => refusals[i]).map(([id]) => id);
      setPicked((p) => Object.fromEntries(Object.entries(p).filter(([id]) => !refused.includes(id))));
      const gone = list.filter((_, i) => refusals[i] === "taken").map(([, n]) => n);
      setNotice({ icon: "alert", text: why === "taken" ? t("seats.gone", { count: gone.length, numbers: seatList(gone) }) : t(`seats.${why}`, { most: MOST_SEATS }) });
      return;
    }
    const held = results.flatMap((r) => (r.status === "fulfilled" ? [r.value.reservation] : []));
    if (held.length < list.length) {
      wrong();
      setNotice({ icon: "alert", text: t("seats.failedText", { count: list.length }) });
      return;
    }
    router.push({
      pathname: "/checkout",
      params: {
        event_id: eventId,
        category_id: kindId,
        reservation_ids: JSON.stringify(held.map((r) => r._id)),
        seat_numbers: numbers,
        expires_at: held.map((r) => r.expires_at).sort()[0],
      },
    });
  };

  const stateOf = (id: string, status: string): SeatState => {
    if (mine.has(id)) return "mine";
    if (status === "available" || released.includes(id)) return "free";
    return status === "booked" ? "taken" : "held";
  };
  const rows: string[] = [];
  for (let i = 0; i < seats.length; i += ACROSS) {
    rows.push(packSeats(seats.slice(i, i + ACROSS).map((s): SeatSpot => ({ id: s._id, number: s.number, state: stateOf(s._id, s.status) }))));
  }

  const total = data?.total ?? 0;
  const blocks = Math.ceil(total / BLOCK);
  const above = stageHeight(width) + 26 + (blocks > 1 ? 56 : 0);
  const offsets = [above];
  for (let i = 0; i < rows.length; i++) offsets.push(offsets[i] + rowHeight(i, width));

  return (
    <>
      <FlatList
        style={{ flex: 1 }}
        data={rows}
        extraData={rows}
        keyExtractor={(_, i) => `${block}-${i}`}
        renderItem={({ item, index }) => <Row row={index} width={width} paper={paper} seats={item} onPress={press} />}
        getItemLayout={(_, i) => ({ length: rowHeight(i, width), offset: offsets[i], index: i })}
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 26, flexGrow: 1 }}
        ListHeaderComponent={
          <View style={{ height: above }}>
            <Stage title={title} paper={paper} width={width} />
            {blocks > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.blocks} style={{ flexGrow: 0 }}>
                {Array.from({ length: blocks }, (_, i) => i + 1).map((b) => {
                  const from = (b - 1) * BLOCK + 1;
                  const to = Math.min(total, b * BLOCK);
                  const on = b === block;
                  return (
                    <Press
                      key={b}
                      feel="tick"
                      onPress={() => setBlock(b)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={t("seats.block", { from, to })}
                      style={[styles.block, { backgroundColor: on ? house.solid : house.panel }]}
                    >
                      <Txt size="small" weight="semi" color={on ? house.onSolid : house.text}>{`${from}–${to}`}</Txt>
                    </Press>
                  );
                })}
              </ScrollView>
            )}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingTop: 60 }}>
              <Holes color={house.text} label={t("common.loading")} />
            </View>
          ) : error ? (
            <Failed />
          ) : (
            <Nothing title={t("seats.emptyTitle")} text={t("seats.emptyText")} />
          )
        }
      />

      <View style={[styles.desk, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {shown ? (
          <Animated.View key={shown.text} entering={FadeIn.duration(160)}>
            <Note icon={shown.icon} tone="warn" style={{ backgroundColor: house.raised }}>
              {shown.text}
            </Note>
          </Animated.View>
        ) : (
          <View style={styles.legend}>
            {(["free", "mine", "held", "taken"] as const).map((s) => (
              <View key={s} accessible style={styles.key}>
                <Picture name={s === "mine" ? `seat-mine-${paper}` : `seat-${s}`} width={17} />
                <Txt size="caption" weight="medium" tone="soft" maxFontSizeMultiplier={1.15}>
                  {t(`seats.${s}`)}
                </Txt>
              </View>
            ))}
          </View>
        )}
        <View style={styles.sum}>
          <Txt size="lead" weight="bold" numberOfLines={2} style={{ flex: 1 }} accessibilityLiveRegion="polite">
            {chosen}
          </Txt>
          <Txt size="small" weight="medium" tone="soft">
            {t("seats.each", { price: shortMoney(price) })}
          </Txt>
        </View>
        <TicketButton
          label={t("seats.hold", { count: list.length })}
          aside={shortMoney(price * list.length)}
          disabled={!list.length || !online}
          loading={busy}
          stub={papers[paper]}
          stubFront={INK}
          onPress={hold}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: 8, paddingHorizontal: GUTTER, paddingTop: 12 },
  block: { minHeight: 44, paddingHorizontal: 16, borderRadius: 13, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  desk: { backgroundColor: house.panel, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderCurve: "continuous", paddingTop: 14, paddingHorizontal: GUTTER, gap: 12 },
  legend: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 24 },
  key: { flexDirection: "row", alignItems: "flex-end", gap: 7 },
  sum: { flexDirection: "row", alignItems: "baseline", gap: 12 },
});

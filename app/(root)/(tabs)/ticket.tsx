import { LongTicket } from "@/components/ticket/LongTicket";
import { WalletTicket } from "@/components/ticket/WalletTicket";
import { Button, RoundButton } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { Screen } from "@/components/ui/Screen";
import { Bone, Failed, Nothing } from "@/components/ui/States";
import { Txt } from "@/components/ui/Txt";
import { useBright } from "@/hooks/useBright";
import { useTabArea } from "@/hooks/useTabArea";
import { useTilt } from "@/hooks/useTilt";
import { api, useLiveQuery } from "@/lib/convex";
import { byDate, hasPassed, isAtHand, isDoorTime, sectionOf, whenLabel, type MyTicket } from "@/lib/events";
import { good, wrong } from "@/lib/haptics";
import { layoutPoster } from "@/theme/poster";
import { GUTTER } from "@/theme/tokens";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { useFocusEffect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ViewInstance } from "react-native";
import Animated, { Easing, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useSharedValue, withTiming } from "react-native-reanimated";
import { captureRef } from "react-native-view-shot";
import { scheduleOnRN } from "react-native-worklets";

const GAP = 14;
/** The line and the buttons under the ticket, with the space around them. */
const FOOT = 118;
const TITLE = { maxLines: 1, maxHeight: 60 };

/** The page is a title, a ticket as large as the room allows, and the line with the buttons. */
function useRoom(measured?: number) {
  const { t } = useTranslation();
  const { width, height, top, bottom } = useTabArea();
  const block = width - GUTTER * 2;
  const free = (measured ?? height) - top - 10 - layoutPoster(t("wallet.title"), block, TITLE).height - 16 - FOOT - bottom;
  const ticketWidth = Math.round(Math.min(width - 68, 380, free * 0.74));
  const ticketHeight = Math.round(Math.min(free, ticketWidth * 1.66));
  return { width, block, ticketWidth, ticketHeight, page: { paddingTop: top + 10, paddingBottom: bottom } };
}

export default function Wallet() {
  const { t } = useTranslation();
  const router = useRouter();
  const area = useTabArea();
  const { data, loading, error } = useLiveQuery(api.tickets.mine, {}, { authenticated: true, cacheKey: "active_tickets" });

  // A ticket that is scanned while you hold it up stays in your hand, stamped, until you leave the page.
  const [inHand, setInHand] = useState<string[]>([]);
  const all = data?.tickets ?? [];
  const live = all.filter(isAtHand).map((ticket) => ticket._id as string);
  if (live.some((id) => !inHand.includes(id))) setInHand([...new Set([...inHand, ...live])]);
  useFocusEffect(useCallback(() => () => setInHand([]), []));
  const tickets = all
    .filter((ticket) => isAtHand(ticket) || (ticket.status === "Used" && inHand.includes(ticket._id) && ticket.event_id && !hasPassed(ticket.event_id.date)))
    .sort(byDate);

  if (tickets.length) return <Hand tickets={tickets} />;
  if (loading) return <Waiting />;
  return (
    <Screen style={{ paddingTop: area.top, paddingBottom: area.bottom }}>
      <View style={styles.centre}>
        {error ? (
          <Failed />
        ) : (
          <Nothing
            picture="roll"
            title={t("wallet.emptyTitle")}
            text={t("wallet.emptyText")}
            action={{ label: t("wallet.emptyAction"), onPress: () => router.navigate("/home") }}
          />
        )}
      </View>
    </Screen>
  );
}

/** The same page while your tickets are on their way. */
function Waiting() {
  const { t } = useTranslation();
  const { block, ticketWidth, ticketHeight, page } = useRoom();
  return (
    <Screen style={page}>
      <PosterTitle width={block} {...TITLE} style={styles.title}>
        {t("wallet.title")}
      </PosterTitle>
      <View style={styles.centre} accessible accessibilityLabel={t("common.loading")}>
        <Bone style={{ width: ticketWidth, height: ticketHeight, borderRadius: 22 }} />
        <View style={styles.foot} />
      </View>
    </Screen>
  );
}

type Notice = { icon: IconName; text: string };

/** Your tickets side by side, one of them in front of you. */
function Hand({ tickets }: { tickets: MyTicket[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const focused = useIsFocused();
  const wanted = useLocalSearchParams<{ event?: string; ticket?: string }>();
  const [height, setHeight] = useState<number>();
  const { width, block, ticketWidth, ticketHeight, page: room } = useRoom(height);
  const step = ticketWidth + GAP;
  const edge = (width - ticketWidth) / 2;

  const list = useAnimatedRef<Animated.FlatList<MyTicket>>();
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => x.set(e.contentOffset.x));
  const [page, setPage] = useState(0);
  const last = tickets.length - 1;
  useAnimatedReaction(
    () => Math.max(0, Math.min(last, Math.round(x.value / step))),
    (now, was) => {
      if (was !== null && now !== was) scheduleOnRN(setPage, now);
    },
    [last, step],
  );
  const index = Math.min(page, last);
  const ticket = tickets[index];
  const event = ticket.event_id!;
  const used = ticket.status === "Used";

  // One side for all of them: with three codes to show, you swipe from code to code.
  const [code, setCode] = useState(false);
  const side = useSharedValue(0);
  useEffect(() => {
    side.set(withTiming(code ? 1 : 0, { duration: 360, easing: Easing.bezier(0.77, 0, 0.175, 1) }));
  }, [code, side]);
  const turn = useCallback(() => setCode((c) => !c), []);
  const tilt = useTilt(!code);
  useBright(code && focused && !used);

  // At the door, the code is there without asking.
  const door = tickets.some((mine) => isDoorTime(mine.event_id!.date));
  useFocusEffect(
    useCallback(() => {
      if (door) setCode(true);
    }, [door]),
  );

  // Coming from an event, a purchase or a notification, that ticket is the one in front.
  const there = tickets.findIndex((mine) => mine._id === wanted.ticket || mine.event_id?._id === wanted.event);
  useEffect(() => {
    if (there < 0) return;
    list.current?.scrollToOffset({ offset: there * step, animated: false });
    router.setParams({ event: undefined, ticket: undefined });
  }, [there, step, list, router]);

  // Once a code is accepted, the next one of the same party comes up.
  const following = used ? tickets.findIndex((mine) => mine.status === "Active" && mine.event_id?._id === event._id) : -1;
  useEffect(() => {
    if (following < 0) return;
    const go = setTimeout(() => list.current?.scrollToOffset({ offset: following * step, animated: true }), 1600);
    return () => clearTimeout(go);
  }, [following, step, list]);

  const long = useRef<ViewInstance>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<(Notice & { of: string }) | null>(null);
  const save = async () => {
    setSaving(true);
    try {
      const { granted } = await requestPermissionsAsync(true);
      const uri = await captureRef(long, { format: "png", quality: 1 });
      if (granted) {
        await Asset.create(uri);
        good();
        setNotice({ of: ticket._id, icon: "check", text: t("wallet.savedText") });
      } else {
        // Without access to the photos there is still the share sheet.
        await Sharing.shareAsync(uri, { mimeType: "image/png" });
      }
    } catch {
      wrong();
      setNotice({ of: ticket._id, icon: "alert", text: t("wallet.saveFailed") });
    }
    setSaving(false);
  };

  const line: { icon?: IconName; text: string } = used
    ? { icon: "check", text: t("wallet.usedText") }
    : notice?.of === ticket._id && code
      ? notice
      : { text: code ? t("wallet.atDoor") : whenLabel(event.date, t) };

  return (
    <Screen onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={room}>
      {/* What the save button makes a picture of. It waits beside the page, where nobody sees it. */}
      {code && (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.beside, { left: width }]}>
          <LongTicket key={ticket._id} ref={long} event={event} section={sectionOf(ticket, t)} seat={String(ticket.seat_id?.number ?? "–")} code={ticket.qr_code} used={used} />
        </View>
      )}
      <PosterTitle width={block} {...TITLE} style={styles.title}>
        {t("wallet.title")}
      </PosterTitle>
      <View style={styles.centre}>
        <Animated.FlatList
          ref={list}
          horizontal
          data={tickets}
          keyExtractor={(mine) => mine._id}
          renderItem={({ item, index: i }) => (
            <WalletTicket
              ticket={item}
              index={i}
              width={ticketWidth}
              height={ticketHeight}
              step={step}
              x={x}
              side={side}
              tilt={tilt}
              code={code}
              onPress={turn}
            />
          )}
          getItemLayout={(_, i) => ({ length: step, offset: edge + step * i, index: i })}
          onScroll={onScroll}
          scrollEventThrottle={16}
          scrollEnabled={tickets.length > 1}
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          disableIntervalMomentum
          initialNumToRender={2}
          windowSize={5}
          contentContainerStyle={{ paddingHorizontal: edge, gap: GAP }}
          style={{ flexGrow: 0, width, height: ticketHeight, overflow: "visible" }}
        />
        <View style={[styles.foot, { width: Math.max(ticketWidth, Math.min(block, 360)) }]}>
          <View style={styles.line} accessibilityLiveRegion="polite">
            {line.icon && <Icon name={line.icon} size={18} />}
            <Txt size="small" weight="semi" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ flex: 1 }}>
              {line.text}
            </Txt>
            {tickets.length > 1 && (
              <Txt size="small" tone="soft" maxFontSizeMultiplier={1.2}>
                {t("wallet.of", { index: index + 1, total: tickets.length })}
              </Txt>
            )}
          </View>
          <View style={styles.buttons}>
            <Button label={code ? t("wallet.flipBack") : t("wallet.flip")} icon={code ? "flip" : "qr"} kind={code ? "quiet" : "solid"} onPress={turn} style={{ flex: 1 }} />
            {code ? (
              <RoundButton icon="download" label={t("wallet.save")} size={56} onPress={saving ? undefined : save} />
            ) : (
              <RoundButton icon="info" label={t("wallet.details")} size={56} onPress={() => router.push({ pathname: "/event/[id]", params: { id: event._id } })} />
            )}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  beside: { position: "absolute", top: 0 },
  title: { marginLeft: GUTTER, marginBottom: 16 },
  centre: { flex: 1, justifyContent: "center", alignItems: "center" },
  foot: { height: FOOT, paddingTop: 12, gap: 10 },
  line: { height: 24, flexDirection: "row", alignItems: "center", gap: 8 },
  buttons: { flexDirection: "row", gap: 10 },
});

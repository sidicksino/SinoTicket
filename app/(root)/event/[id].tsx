import { TicketChoice } from "@/components/event/TicketChoice";
import LoadingScreen from "@/components/LoadingScreen";
import { Button, RoundButton } from "@/components/ui/Button";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { Print } from "@/components/ui/Print";
import { Screen, TopBar } from "@/components/ui/Screen";
import { Failed, Note, Nothing } from "@/components/ui/States";
import { TicketButton } from "@/components/ui/TicketButton";
import { Txt } from "@/components/ui/Txt";
import { OnPaper, useTheme } from "@/context/ThemeContext";
import { useEvent } from "@/hooks/useEvent";
import { isSoldOut, running, seatsLeft, whenLabel } from "@/lib/events";
import { longDay, posterDay, shortMoney, time } from "@/lib/format";
import { layoutPoster } from "@/theme/poster";
import { GUTTER, INK, paperOf, papers, stubOf } from "@/theme/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Platform, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Height of the bar with the button, without the safe area. */
const BUY = 75;
/** Height of the bar at the top, without the safe area. */
const BAR = 58;

function openMap(place: string) {
  const q = encodeURIComponent(place);
  const web = `https://www.google.com/maps/search/?api=1&query=${q}`;
  Linking.openURL(Platform.OS === "ios" ? `maps://?q=${q}` : `geo:0,0?q=${q}`).catch(() => Linking.openURL(web).catch(() => {}));
}

export default function EventPage() {
  const id = String(useLocalSearchParams<{ id: string }>().id);
  const { t } = useTranslation();
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { event, loading, error, isOffline } = useEvent(id);
  const [picked, setPicked] = useState<string | null>(null);

  // Once the big title has gone under the bar, the bar says which event this is.
  const scrolled = useSharedValue(0);
  const titleEnd = useSharedValue(1000);
  const onScroll = useAnimatedScrollHandler((e) => scrolled.set(e.contentOffset.y));
  const under = useDerivedValue(() => withTiming(scrolled.value > titleEnd.value ? 1 : 0, { duration: 160 }));
  const whenStyle = useAnimatedStyle(() => ({ opacity: 1 - under.value }));
  const whatStyle = useAnimatedStyle(() => ({ opacity: under.value }));

  if (!event) {
    if (loading) return <LoadingScreen />;
    return (
      <Screen>
        <TopBar />
        <View style={styles.state}>
          {error ? <Failed /> : <Nothing picture="megaphone" title={t("event.goneTitle")} text={t("event.goneText")} action={{ label: t("home.seeAll"), onPress: () => router.dismissTo("/home") }} />}
        </View>
      </Screen>
    );
  }

  const paper = paperOf(event.category);
  const block = width - GUTTER * 2;
  // The picture takes what is left of the first page, less the top of the first ticket.
  const title = { maxHeight: height * 0.26, maxLines: 4 };
  const above = insets.top + BAR + 10 + layoutPoster(event.title, block, title).height + 93;
  const picture = Math.round(Math.max(190, Math.min(height * 0.36, height - above - BUY - insets.bottom - 92)));
  const over = event.status === "Ended";
  const soldOut = isSoldOut(event);
  const kinds = event.ticket_categories;
  const open = kinds.filter((k) => seatsLeft(k) > 0);
  // The cheapest one is ready, so that one tap is enough for most people.
  const kind = open.find((k) => k.category_id === picked) ?? [...open].sort((a, b) => a.price - b.price)[0];
  const place = event.venue_id;

  const share = () =>
    Share.share({
      title: event.title,
      message: t("event.shareText", {
        title: event.title,
        date: `${longDay(event.date)}, ${time(event.date)}`,
        venue: place?.name ?? t("when.venueSoon"),
        link: `sinoticket://event/${event._id}`,
      }),
    }).catch(() => {});

  return (
    <Screen bar="dark">
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 14) + BUY + 28 }}>
        <OnPaper paper={paper}>
          <View style={{ paddingTop: insets.top + BAR + 10, backgroundColor: papers[paper] }}>
            <View style={[styles.above, { backgroundColor: papers[paper] }]} />
            <View onLayout={(e) => titleEnd.set(e.nativeEvent.layout.height)} style={styles.inset}>
              <PosterTitle width={block} {...title}>
                {event.title}
              </PosterTitle>
            </View>
            <View accessible accessibilityLabel={`${longDay(event.date)}, ${time(event.date)}`} style={styles.date}>
              <PosterTitle width={block * 0.64 - 16} maxHeight={40} maxCap={27} maxLines={1} header={false}>
                {posterDay(event.date)}
              </PosterTitle>
              <View style={styles.bar} />
              <PosterTitle width={block * 0.36 - 16} maxHeight={40} maxCap={27} maxLines={1} header={false}>
                {time(event.date)}
              </PosterTitle>
            </View>
            <Print uri={event.imageUrl} category={event.category} seed={event._id} width={width} height={picture} melt={80} />
          </View>
        </OnPaper>

        {isOffline && (
          <Note icon="offline" style={{ marginHorizontal: GUTTER, marginTop: 16 }}>
            {t("states.offline")}
          </Note>
        )}

        <View style={styles.part}>
          {over ? (
            <Note icon="clock">{t("event.over")}</Note>
          ) : kinds.length ? (
            <>
              <Txt size="title" weight="bold" accessibilityRole="header">
                {t("event.tickets")}
              </Txt>
              <View accessibilityRole="radiogroup" style={{ gap: 10, marginTop: 4 }}>
                {kinds.map((k) => (
                  <TicketChoice key={k.category_id} kind={k} paper={paper} width={block} chosen={k === kind} onChoose={() => setPicked(k.category_id)} />
                ))}
              </View>
            </>
          ) : (
            <Note icon="hourglass">{t("event.noTickets")}</Note>
          )}
        </View>

        <View style={[styles.part, styles.place]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size="title" weight="bold" accessibilityRole="header">
              {place?.name ?? t("when.venueSoon")}
            </Txt>
            {place?.location ? <Txt tone="soft">{place.location}</Txt> : null}
          </View>
          {place && <Button small kind="quiet" icon="pin" label={t("event.directions")} onPress={() => openMap([place.name, place.location].filter(Boolean).join(", "))} />}
        </View>

        {event.description ? (
          <View style={styles.part}>
            <Txt size="title" weight="bold" accessibilityRole="header">
              {t("event.about")}
            </Txt>
            <Txt>{event.description}</Txt>
          </View>
        ) : null}

        {event.artist_lineup.length > 0 && (
          <View style={styles.part}>
            <Txt size="title" weight="bold" accessibilityRole="header">
              {t("event.lineup")}
            </Txt>
            <View>
              {running(event.artist_lineup).map((act, i) => (
                <View key={`${act.name}${i}`} style={[styles.act, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}>
                  <Txt weight="semi" tone="soft" style={styles.actTime}>
                    {act.time}
                  </Txt>
                  <Txt weight="semi" style={{ flex: 1 }}>
                    {act.name}
                  </Txt>
                </View>
              ))}
            </View>
          </View>
        )}
      </Animated.ScrollView>

      {/* The page scrolls under a strip of the same paper, so the clock and the buttons are always readable. */}
      <View style={[styles.top, { backgroundColor: papers[paper] }]}>
        <OnPaper paper={paper}>
          <TopBar
            right={<RoundButton icon="share" label={t("event.share")} onPress={share} />}
            title={
              <>
                <Animated.View style={whenStyle}>
                  <Txt weight="semi" align="center" numberOfLines={1}>
                    {whenLabel(event.date, t, event.status)}
                  </Txt>
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, whatStyle]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  <Txt weight="bold" align="center" numberOfLines={1}>
                    {event.title}
                  </Txt>
                </Animated.View>
              </>
            }
          />
        </OnPaper>
      </View>

      {!over && kinds.length > 0 && (
        <View style={[styles.buy, { paddingBottom: Math.max(insets.bottom, 14), backgroundColor: c.ground, borderTopColor: c.line }]}>
          {kind && !kind.section_id ? (
            <Note icon="hourglass">{t("event.noSeats")}</Note>
          ) : (
            <TicketButton
              label={soldOut ? t("event.soldOut") : t("event.choose")}
              aside={kind ? shortMoney(kind.price) : "—"}
              disabled={soldOut}
              stub={papers[stubOf(paper)]}
              stubFront={INK}
              onPress={() => kind && router.push({ pathname: "/seat-selection", params: { event_id: event._id, category_id: kind.category_id } })}
            />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  above: { position: "absolute", left: 0, right: 0, bottom: "100%", height: 900 },
  inset: { marginHorizontal: GUTTER },
  date: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginHorizontal: GUTTER, marginTop: 18, marginBottom: 12, paddingVertical: 13, borderTopWidth: 3, borderBottomWidth: 3, borderColor: INK },
  bar: { width: 3, alignSelf: "stretch", marginVertical: -13, backgroundColor: INK },
  part: { paddingHorizontal: GUTTER, marginTop: 26, gap: 8 },
  place: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  act: { flexDirection: "row", gap: 14, paddingVertical: 12 },
  actTime: { width: 64 },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  buy: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: GUTTER, borderTopWidth: 1 },
  state: { flex: 1, justifyContent: "center", paddingBottom: 60 },
});

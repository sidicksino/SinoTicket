import { EventRow } from "@/components/event/EventRow";
import { Deck } from "@/components/home/Deck";
import { KindChips } from "@/components/home/KindChips";
import { NextEvent } from "@/components/home/NextEvent";
import { Avatar } from "@/components/ui/Avatar";
import { RoundButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Screen } from "@/components/ui/Screen";
import { Bone, Failed, Note, Nothing } from "@/components/ui/States";
import { Txt } from "@/components/ui/Txt";
import { OnPaper } from "@/context/ThemeContext";
import { useCompact } from "@/hooks/useCompact";
import { useTabArea } from "@/hooks/useTabArea";
import { api, useLiveQuery } from "@/lib/convex";
import { byDate, isAtHand, keep, matches, type Kind } from "@/lib/events";
import { GUTTER, INK, font, paperOf, papers } from "@/theme/tokens";
import { useUser } from "@clerk/expo";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

/** Posters in the deck: the nearest events by date. What comes later is listed under it. */
const DECK = 3;

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const area = useTabArea();
  const { user } = useUser();
  const field = useRef<TextInputInstance>(null);
  const [kind, setKind] = useState<Kind>("All");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const searching = focused || query.length > 0;

  const { data, loading, error, isOffline } = useLiveQuery(api.events.list, { limit: 100 });
  const mine = useLiveQuery(api.tickets.mine, {}, { authenticated: true, cacheKey: "active_tickets" });
  const unread = useLiveQuery(api.notifications.unreadCount, {}, { authenticated: true }).data?.count ?? 0;

  const events = data?.events ?? [];
  useEffect(() => keep(data?.events ?? []), [data]);
  const shown = kind === "All" ? events : events.filter((e) => e.category === kind);
  const found = query.trim() ? events.filter((e) => matches(e, query)) : events;
  const next = (mine.data?.tickets ?? []).filter(isAtHand).sort(byDate)[0];

  // The first page shows a whole poster, whatever the size of the phone.
  const compact = useCompact();
  const [headHeight, setHeadHeight] = useState(area.top + (compact ? 200 : 232));
  const block = area.width - GUTTER * 2;
  const strip = next && kind === "All" ? next : undefined;
  const posterWidth = shown.length === 1 ? block : Math.min(area.width * 0.78, 340);
  const free = area.height - headHeight - area.bottom - 20 - (strip ? 112 : 20) - (isOffline ? 53 : 0);
  const posterHeight = Math.round(Math.max(compact ? 290 : 330, Math.min(posterWidth * 1.34, free)));

  // The top of the page is a sheet of the paper you are looking for.
  const paper = kind === "All" ? "azur" : paperOf(kind);
  const flood = useSharedValue<string>(papers.azur);
  useEffect(() => {
    flood.set(withTiming(papers[paper], { duration: 240 }));
  }, [flood, paper]);
  const flooded = useAnimatedStyle(() => ({ backgroundColor: flood.value }));

  const leaveSearch = () => {
    setQuery("");
    field.current?.blur();
  };

  return (
    <Screen bar="dark">
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: area.bottom + 18, flexGrow: 1 }}
      >
        <OnPaper paper={paper}>
          <Animated.View style={[{ paddingTop: area.top + 6 }, flooded]} onLayout={(e) => !searching && setHeadHeight(e.nativeEvent.layout.height)}>
            {/* Pulling the page down shows more of the same sheet. */}
            <Animated.View style={[styles.above, flooded]} />
            <View style={styles.tools}>
              {!searching && (
                <Press onPress={() => router.navigate("/profile")} accessibilityLabel={t("home.profile")} give={0.92} hitSlop={6}>
                  <Avatar uri={user?.hasImage ? user.imageUrl : null} name={user?.fullName} />
                </Press>
              )}
              <View style={styles.search}>
                <Icon name="search" size={20} color={INK} />
                <TextInput
                  ref={field}
                  value={query}
                  onChangeText={setQuery}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  placeholder={t("home.searchPlaceholder")}
                  placeholderTextColor="#6C6975"
                  accessibilityLabel={t("home.search")}
                  returnKeyType="search"
                  autoCorrect={false}
                  maxFontSizeMultiplier={1.2}
                  style={styles.input}
                />
              </View>
              {searching ? (
                <RoundButton icon="close" label={t("home.clearSearch")} onPress={leaveSearch} />
              ) : (
                <RoundButton icon="bell" badge={unread > 0} label={unread ? t("home.unread", { count: unread }) : t("home.notifications")} onPress={() => router.push("/notifications")} />
              )}
            </View>
            {!searching && (
              <>
                <PosterTitle width={block} maxHeight={compact ? 60 : 92} maxLines={1} style={styles.title}>
                  {t("home.title")}
                </PosterTitle>
                <KindChips value={kind} onChange={setKind} />
              </>
            )}
            <View style={{ height: searching ? 14 : 18 }} />
          </Animated.View>
        </OnPaper>

        {isOffline && (
          <Note icon="offline" style={styles.note}>
            {t("states.offline")}
          </Note>
        )}

        {error ? (
          <View style={styles.state}>
            <Failed />
          </View>
        ) : searching ? (
          <Animated.View entering={FadeIn.duration(150)} style={styles.list}>
            {query.trim() && found.length ? (
              <Txt size="small" tone="soft" accessibilityLiveRegion="polite">
                {t("home.results", { count: found.length })}
              </Txt>
            ) : null}
            {found.map((event) => (
              <EventRow key={event._id} event={event} />
            ))}
            {!found.length && query.trim() ? (
              <Nothing title={t("home.noMatchTitle")} text={t("home.noMatch", { query: query.trim() })} />
            ) : null}
          </Animated.View>
        ) : loading ? (
          <View style={styles.bones} accessibilityLabel={t("common.loading")}>
            <Bone style={{ width: posterWidth, height: posterHeight, borderRadius: 22 }} />
            <Bone style={{ width: posterWidth, height: posterHeight, borderRadius: 22 }} />
          </View>
        ) : shown.length ? (
          <>
            <View style={styles.deck}>
              <Deck key={kind} events={shown.slice(0, DECK)} width={posterWidth} height={posterHeight} />
            </View>
            {strip && (
              <View style={styles.next}>
                <NextEvent ticket={strip} width={block} />
              </View>
            )}
            {shown.length > DECK && (
              <View style={styles.list}>
                <Txt size="title" weight="bold" accessibilityRole="header" style={{ marginBottom: 4 }}>
                  {t("home.more")}
                </Txt>
                {shown.slice(DECK).map((event) => (
                  <EventRow key={event._id} event={event} />
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={styles.state}>
            <Nothing
              picture="megaphone"
              title={t("home.emptyTitle")}
              text={kind === "All" ? t("home.emptyAll") : t("home.emptyCategory", { category: t(`category.${kind}`).toLowerCase() })}
              action={kind === "All" ? undefined : { label: t("home.seeAll"), onPress: () => setKind("All") }}
            />
          </View>
        )}
      </Animated.ScrollView>
      {/* Once the page has scrolled, the clock still stands on the sheet. */}
      <Animated.View pointerEvents="none" style={[styles.clock, { height: area.top }, flooded]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  above: { position: "absolute", left: 0, right: 0, bottom: "100%", height: 900 },
  tools: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: GUTTER },
  search: { flex: 1, height: 44, borderRadius: 15, borderCurve: "continuous", backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 13 },
  input: { flex: 1, height: 44, padding: 0, fontFamily: font.medium, fontSize: 16, color: INK },
  title: { marginHorizontal: GUTTER, marginTop: 20, marginBottom: 14 },
  clock: { position: "absolute", top: 0, left: 0, right: 0 },
  note: { marginHorizontal: GUTTER, marginTop: 14 },
  deck: { paddingTop: 20 },
  next: { paddingHorizontal: GUTTER, paddingTop: 18 },
  list: { paddingHorizontal: GUTTER, paddingTop: 18 },
  bones: { flexDirection: "row", gap: 14, paddingLeft: GUTTER, paddingTop: 20, overflow: "hidden" },
  state: { flex: 1, justifyContent: "center", paddingVertical: 24 },
});

import { ratio } from "@/assets/3d";
import { Button } from "@/components/ui/Button";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Screen } from "@/components/ui/Screen";
import { Spin3D, loadTurn } from "@/components/ui/Spin3D";
import { Txt } from "@/components/ui/Txt";
import { OnPaper } from "@/context/ThemeContext";
import { useTilt } from "@/hooks/useTilt";
import { thud, tick } from "@/lib/haptics";
import { markOnboardingSeen } from "@/lib/onboarding";
import { useIntroRunning } from "@/lib/splash";
import { GUTTER, INK, papers, type Paper } from "@/theme/tokens";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

const PAGES = [
  { key: "one", paper: "azur", turn: "arch", size: 0.86 },
  { key: "two", paper: "rose", turn: "row", size: 1.3 },
  { key: "three", paper: "pelouse", turn: "tear", size: 0.93 },
] as const satisfies readonly { key: string; paper: Paper; turn: "arch" | "row" | "tear"; size: number }[];
const GROUNDS = PAGES.map((p) => papers[p.paper]);
const LAST = PAGES.length - 1;
/** Halfway into the last page the stub comes off. */
const TORN = 1.55;

/** One object on the stage. It crosses a little faster than the words, so it seems to stand in front of them. */
function Prop({ index, at, tilt, height, covered, label }: { index: number; at: SharedValue<number>; tilt: SharedValue<number>; height: number; covered: boolean; label?: string }) {
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const page = PAGES[index];
  const size = Math.min(width * page.size, height * ratio[page.turn]);
  const arrive = useSharedValue(index === 0 && !still ? 0 : 1);

  useEffect(() => {
    let alive = true;
    loadTurn(page.turn)
      .then(() => alive && !covered && arrive.set(withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) })))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [arrive, covered, page.turn]);

  const progress = useDerivedValue(() => {
    if (index === 2) return still ? 1 : (at.value - 1.25) / 0.75;
    if (still) return 0.5;
    if (index === 1) return at.value / 2 + tilt.value * 0.16;
    return 0.5 + at.value * 0.5 + tilt.value * 0.22 - (1 - arrive.value) * 0.42;
  });
  const place = useAnimatedStyle(() =>
    still
      ? { opacity: 1 - Math.min(1, Math.abs(index - at.value) * 1.6) }
      : { transform: [{ translateX: (index - at.value) * width * 1.18 }] },
  );

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.prop, place]} accessibilityElementsHidden={!label} importantForAccessibility={label ? "auto" : "no-hide-descendants"}>
      <Spin3D name={page.turn} width={size} progress={progress} label={label} />
    </Animated.View>
  );
}

/** How far you are: the three holes of the ticket, punched one after the other. */
function Punch({ index, at }: { index: number; at: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, at.value - index + 1));
    return { opacity: p, transform: [{ scale: 0.4 + p * 0.6 }] };
  });
  return (
    <View style={styles.hole}>
      <Animated.View style={[styles.punched, fill]} />
    </View>
  );
}

export default function Onboarding() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 720;
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const tilt = useTilt();
  const at = useSharedValue(0);
  const [page, setPage] = useState(0);
  const covered = useIntroRunning();

  const onScroll = useAnimatedScrollHandler((e) => {
    at.value = Math.max(0, Math.min(LAST, e.contentOffset.x / width));
  });
  useAnimatedReaction(
    () => Math.round(at.value),
    (now, before) => {
      if (before === null || now === before) return;
      scheduleOnRN(setPage, now);
      if (now < LAST) scheduleOnRN(tick);
    },
  );
  useAnimatedReaction(
    () => at.value > TORN,
    (now, before) => {
      if (now && before === false) scheduleOnRN(thud);
    },
  );

  const ground = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(at.value, [0, 1, 2], GROUNDS),
  }));
  const skipStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (LAST - at.value) * 2)) }));

  const finish = () => {
    markOnboardingSeen();
    router.replace("/(auth)/welcome");
  };
  const next = () => (page === LAST ? finish() : scroller.current?.scrollTo({ x: (page + 1) * width, animated: true }));

  const top = insets.top + 54;
  const words = compact ? 184 : 232;
  const foot = 56 + (compact ? 14 : 22) + Math.max(insets.bottom, 12) + 6;

  // The words slide in once the first object stands there.
  const appear = useSharedValue(0);
  useEffect(() => {
    if (!covered) appear.set(withDelay(120, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
  }, [appear, covered]);
  const appearing = useAnimatedStyle(() => ({ opacity: appear.value, transform: [{ translateY: (1 - appear.value) * 18 }] }));

  return (
    <Screen paper="azur">
      <Animated.View style={[StyleSheet.absoluteFill, ground]} />

      <View pointerEvents="none" style={[styles.stage, { top, bottom: words + foot }]}>
        {PAGES.map((p, i) => (
          <Prop key={p.key} index={i} at={at} tilt={tilt.x} covered={covered} height={height - top - words - foot} label={page === i ? t(`onboarding.${p.key}.picture`) : undefined} />
        ))}
      </View>

      <Animated.View style={[styles.fill, appearing]}>
        <Animated.ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          bounces={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
        >
          {PAGES.map((p, i) => (
            <View key={p.key} style={[styles.page, { width, paddingBottom: foot }]} accessibilityElementsHidden={page !== i} importantForAccessibility={page === i ? "auto" : "no-hide-descendants"}>
              <View style={{ height: words, justifyContent: "flex-end", gap: compact ? 10 : 14 }}>
                <PosterTitle width={width - 2 * GUTTER} maxHeight={words - (compact ? 60 : 84)} maxLines={3}>
                  {t(`onboarding.${p.key}.title`)}
                </PosterTitle>
                <Txt size={compact ? "body" : "lead"} weight="medium" style={{ minHeight: compact ? 46 : 52 }}>
                  {t(`onboarding.${p.key}.text`)}
                </Txt>
              </View>
            </View>
          ))}
        </Animated.ScrollView>
      </Animated.View>

      <Animated.View style={[styles.skip, { top: insets.top + 6 }, skipStyle]} pointerEvents={page === LAST ? "none" : "auto"}>
        <Press onPress={finish} hitSlop={8} style={styles.skipButton} accessibilityElementsHidden={page === LAST}>
          <Txt weight="semi" color={INK}>{t("common.skip")}</Txt>
        </Press>
      </Animated.View>

      <View style={[styles.foot, { bottom: Math.max(insets.bottom, 12) + 6 }]}>
        <View style={styles.holes} accessible accessibilityRole="progressbar" accessibilityValue={{ text: `${page + 1} / ${PAGES.length}` }}>
          {PAGES.map((p, i) => (
            <Punch key={p.key} index={i} at={at} />
          ))}
        </View>
        <OnPaper paper={PAGES[page].paper}>
          <Button label={page === LAST ? t("common.start") : t("common.next")} onPress={next} style={{ minWidth: 156 }} />
        </OnPaper>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  stage: { position: "absolute", left: 0, right: 0 },
  prop: { alignItems: "center", justifyContent: "center" },
  page: { justifyContent: "flex-end", paddingHorizontal: GUTTER },
  skip: { position: "absolute", right: GUTTER - 10 },
  skipButton: { minHeight: 44, paddingHorizontal: 10, justifyContent: "center" },
  foot: { position: "absolute", left: GUTTER, right: GUTTER, height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  holes: { flexDirection: "row", gap: 10 },
  hole: { width: 15, height: 15, borderRadius: 8, borderWidth: 2, borderColor: INK, alignItems: "center", justifyContent: "center" },
  punched: { width: 15, height: 15, borderRadius: 8, backgroundColor: INK },
});

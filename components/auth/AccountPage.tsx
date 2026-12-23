import { PosterTitle } from "@/components/ui/PosterTitle";
import { Screen, TopBar } from "@/components/ui/Screen";
import { Txt } from "@/components/ui/Txt";
import { OnPaper, useTheme } from "@/context/ThemeContext";
import { useCompact } from "@/hooks/useCompact";
import { useKeyboard } from "@/hooks/useKeyboard";
import { GUTTER, papers } from "@/theme/tokens";
import { Stack } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** The room above the sheet, for what stands or hangs there. All positions are counted from the top of the page. */
export type Stage = {
  width: number;
  /** The first line below the clock. */
  top: number;
  /** Where the sheet begins while nobody types. */
  rest: number;
  /** Where it begins right now. It rises with the keyboard. */
  edge: SharedValue<number>;
};

type Props = {
  title: string;
  /** Only when the title and the fields do not say what to do. */
  text?: string;
  scene: (stage: Stage) => ReactNode;
  /** The fields and the main button: everything that has to stay in sight above the keyboard. */
  children: ReactNode;
  /** The other ways in. They may disappear behind the keyboard. */
  footer?: ReactNode;
  /** The title stays while you type. Otherwise it makes room for the scene. */
  keepTitle?: boolean;
  /** Given on the later steps of a form: back then means the step before, not the page before. */
  onBack?: () => void;
};

/** Letters that fit on one line of a title. "Nouveau mot de passe" takes two. */
const ONE_LINE = 14;
/** Widest the form gets, on a tablet. */
const COLUMN = 520;
const CORNER = 30;
/** Between the button and the keyboard. */
const ABOVE_KEYS = 12;
/** Between the edge of the sheet and the fields while you type. */
const ABOVE_FIELDS = 16;
/** The least there is to see of the scene. With less than that the page scrolls. */
const LEAST = 66;

/** Goes along with the keyboard of the phone. */
const along = (to: number) =>
  Platform.OS === "ios" ? withSpring(to, { stiffness: 333, damping: 36.5, mass: 1 }) : withTiming(to, { duration: 250, easing: Easing.bezier(0.4, 0, 0.2, 1) });

/**
 * The frame of all account pages: a real object on blue, and under it a plain sheet with the form.
 *
 * While you type, the sheet rises with the keyboard just far enough to keep the fields and the button in sight, the
 * title makes room, and the object above gets smaller with what is left. Nothing scrolls, except with very large text
 * on a small phone.
 */
export function AccountPage({ title, text, scene, children, footer, keepTitle, onBack }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = useCompact();
  const keys = useKeyboard();

  const [page, setPage] = useState({ now: height, full: height });
  const [sheet, setSheet] = useState({ now: 0, first: 0 });
  const [head, setHead] = useState(0);
  const [needed, setNeeded] = useState(0);
  const measure = (set: (value: number) => void) => (e: LayoutChangeEvent) => set(Math.round(e.nativeEvent.layout.height));

  const lines = title.length > ONE_LINE ? 2 : 1;
  const above = compact ? 20 : 26;
  const measured = sheet.now > 0 && needed > 0;
  const tall = measured && page.full - sheet.now < insets.top + LEAST;
  const rest = Math.max(page.now - sheet.now, insets.top + LEAST);

  // Android may make the page shorter instead of covering it. Then the sheet has to go down, not up.
  const typing = keys !== undefined && measured && !tall;
  const covered = typing ? Math.max(0, page.now - keys) : 0;
  const rise = above + head + needed + ABOVE_KEYS + covered - sheet.now;
  const lifted = !typing ? 0 : covered > 0 ? Math.max(0, rise) : rise;
  const folded = typing && !keepTitle ? above + head - ABOVE_FIELDS : 0;

  const base = useSharedValue(rest);
  const lift = useSharedValue(0);
  const fold = useSharedValue(0);
  useEffect(() => base.set(rest), [base, rest]);
  useEffect(() => lift.set(along(lifted)), [lift, lifted]);
  useEffect(() => fold.set(along(folded)), [fold, folded]);
  const edge = useDerivedValue(() => base.value - lift.value + fold.value);

  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value }] }));
  const lowered = useAnimatedStyle(() => ({ transform: [{ translateY: fold.value }] }));
  // Only seen while the sheet is behind it, never on top of the scene.
  const folding = useAnimatedStyle(() => ({ opacity: interpolate(fold.value, [0, above], [1, 0], "clamp") }));
  // Gone before the keyboard covers it: the keys of an iPhone are of glass, and its colours would shine through.
  const covering = useAnimatedStyle(() => ({ opacity: interpolate(lift.value, [0, 90], [1, 0], "clamp") }));

  useEffect(() => {
    if (!onBack) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => listener.remove();
  }, [onBack]);

  const column = Math.min(width, COLUMN);
  return (
    <Screen
      bar="dark"
      style={styles.page}
      onLayout={(e) => {
        const now = Math.round(e.nativeEvent.layout.height);
        setPage((before) => ({ now, full: Math.max(before.full, now) }));
      }}
    >
      <Stack.Screen options={{ gestureEnabled: !onBack }} />
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {measured && scene({ width, top: insets.top, rest, edge })}
      </View>

      <Animated.View style={[StyleSheet.absoluteFill, rising]}>
        {/* The sheet goes on below the page: once it has gone up, this is what you see through the keyboard. */}
        <View style={[styles.floor, { height: page.full, backgroundColor: c.ground }]} />
        <KeyboardAvoidingView enabled={tall && Platform.OS === "android"} behavior="padding" style={styles.fill}>
          <ScrollView
            scrollEnabled={tall}
            automaticallyAdjustKeyboardInsets={tall}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
            contentContainerStyle={[styles.content, { paddingTop: insets.top + LEAST }]}
          >
            <View
              // Later steps may need less. The sheet stays as it was, so that the scene stays too.
              style={{ paddingTop: above, paddingBottom: Math.max(insets.bottom + 4, footer ? 12 : GUTTER), minHeight: sheet.first }}
              onLayout={measure((now) => setSheet((before) => ({ now, first: before.first || now })))}
            >
              <Animated.View style={[styles.sheet, { backgroundColor: c.ground }, lowered]} />
              <View style={[styles.column, { width: column }]}>
                <Animated.View style={[{ gap: compact ? 10 : 14, paddingBottom: compact ? 14 : 20 }, folding]} onLayout={measure(setHead)}>
                  <PosterTitle key={title} width={column - 2 * GUTTER} maxHeight={(compact ? 44 : 58) * (lines > 1 ? 1.75 : 1)} maxLines={lines}>
                    {title}
                  </PosterTitle>
                  {text && <Txt tone="soft">{text}</Txt>}
                </Animated.View>
                <View style={styles.needed} onLayout={measure(setNeeded)}>
                  {children}
                </View>
                <Animated.View style={covering}>{footer}</Animated.View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>

      <OnPaper paper="azur">
        <TopBar onBack={onBack} style={styles.bar} />
      </OnPaper>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { backgroundColor: papers.azur },
  bar: { position: "absolute", top: 0, left: 0 },
  floor: { position: "absolute", left: 0, right: 0, top: "100%", marginTop: -CORNER },
  content: { flexGrow: 1, justifyContent: "flex-end" },
  sheet: {
    ...StyleSheet.absoluteFill,
    bottom: -CORNER,
    borderTopLeftRadius: CORNER,
    borderTopRightRadius: CORNER,
    borderCurve: "continuous",
    boxShadow: "0 -8px 22px rgba(10, 30, 90, 0.24)",
  },
  needed: { gap: 14 },
  column: { alignSelf: "center", paddingHorizontal: GUTTER },
});

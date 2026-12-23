import { ratio, splashFit } from "@/assets/3d";
import { introTicket } from "@/components/Intro";
import { Button } from "@/components/ui/Button";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { Screen } from "@/components/ui/Screen";
import { Segments } from "@/components/ui/Segments";
import { Spin3D } from "@/components/ui/Spin3D";
import { Txt } from "@/components/ui/Txt";
import { useTilt } from "@/hooks/useTilt";
import { getCurrentLanguage, setAppLanguage } from "@/i18n";
import { useIntroRunning } from "@/lib/splash";
import { GUTTER } from "@/theme/tokens";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Comes up from below once the intro is gone. */
function Rise({ on, delay, children, style }: { on: boolean; delay: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (on) p.set(withDelay(delay, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
  }, [on, delay, p]);
  const rising = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 26 }] }));
  return <Animated.View style={[style, rising]}>{children}</Animated.View>;
}

/** The front door. The ticket of the launch screen glides up to its place and the words appear under it. */
export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const compact = height < 720;
  const covered = useIntroRunning();
  const [fromIntro] = useState(covered && !still);

  const tilt = useTilt();
  const turn = useDerivedValue(() => 0.5 + tilt.x.value * 0.5);

  const [room, setRoom] = useState<{ y: number; height: number }>();
  const size = Math.min(width * 0.94, (room?.height ?? height * 0.4) * ratio.hero, 460);
  // Where the launch screen left the ticket, seen from its resting place here.
  const from = room && { scale: introTicket.width / size, y: height / 2 + introTicket.dy - (room.y + room.height / 2) };
  // Facing you, the ticket does not stand quite in the middle of its picture.
  const beside = -splashFit.x * size;
  const arrived = useSharedValue(fromIntro ? 0 : 1);
  useEffect(() => {
    if (!covered) arrived.set(withSpring(1, { damping: 17, stiffness: 120, mass: 0.9 }));
  }, [covered, arrived]);
  const place = useAnimatedStyle(() => {
    if (!from) return { opacity: 0 };
    const away = 1 - arrived.value;
    const scale = 1 - (1 - from.scale) * away;
    return {
      opacity: 1,
      transform: [{ translateX: beside * scale }, { translateY: from.y * away + tilt.y.value * 7 }, { scale }],
    };
  });

  const language = getCurrentLanguage();
  const wait = fromIntro ? 130 : 0;

  return (
    <Screen paper="azur">
      <Rise on={!covered} delay={wait} style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Segments
          label={t("profile.language")}
          value={language}
          onChange={(value) => void setAppLanguage(value)}
          options={[
            { value: "fr", label: "FR", spoken: t("language.fr") },
            { value: "en", label: "EN", spoken: t("language.en") },
          ]}
        />
      </Rise>

      <View
        style={styles.stage}
        onLayout={(e) => {
          const { y, height: h } = e.nativeEvent.layout;
          setRoom({ y, height: h });
        }}
      >
        <Animated.View style={place}>
          <Spin3D name="hero" width={size} progress={turn} label={t("welcome.picture")} />
        </Animated.View>
      </View>

      <View style={[styles.words, { gap: compact ? 10 : 14, paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Rise on={!covered} delay={wait + 40}>
          <PosterTitle key={language} width={width - 2 * GUTTER} maxHeight={compact ? 104 : 148} maxLines={3}>
            {t("welcome.title")}
          </PosterTitle>
        </Rise>
        <Rise on={!covered} delay={wait + 90}>
          <Txt size={compact ? "body" : "lead"} weight="medium">{t("welcome.text")}</Txt>
        </Rise>
        <Rise on={!covered} delay={wait + 140} style={{ gap: 10, marginTop: compact ? 2 : 8 }}>
          <Button label={t("welcome.create")} onPress={() => router.push("/(auth)/sign-up")} />
          <Button label={t("welcome.signIn")} kind="quiet" onPress={() => router.push("/(auth)/sign-in")} />
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: "flex-end", paddingHorizontal: GUTTER },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", zIndex: 1 },
  words: { paddingHorizontal: GUTTER },
});

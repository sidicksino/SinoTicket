import { ratio, splashFit } from "@/assets/3d";
import { Spin3D, loadTurn } from "@/components/ui/Spin3D";
import { hideNativeSplash } from "@/lib/splash";
import { papers } from "@/theme/tokens";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Image, Platform, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

/** Must match `imageWidth` of the expo-splash-screen plugin in app.json. */
const NATIVE_WIDTH = Platform.OS === "android" ? 190 : 260;
const WIDTH = NATIVE_WIDTH * splashFit.scale;
const HEIGHT = WIDTH / ratio.hero;
/** Where the ticket stands when the intro ends. The welcome page picks it up there. */
export const introTicket = { width: WIDTH, dy: -splashFit.y * HEIGHT };
/** Long enough to read as intended, never long enough to wait for. */
const MIN_VISIBLE_MS = 850;
/** Time for the page underneath to be painted. */
const SETTLE_MS = 90;
/** If the turning ticket is not there by then, the app starts without it. */
const PATIENCE_MS = 2500;

type Props = {
  /** The page underneath has been chosen and mounted. */
  ready: boolean;
  /** The page carries on with the same ticket, so nothing has to fade. */
  seamless: boolean;
  onFinish: () => void;
};

/** The ticket of the launch screen gets a flick and swings round once while the session loads. See lib/splash.ts. */
export default function Intro({ ready, seamless, onFinish }: Props) {
  const still = useReducedMotion();
  const [painted, setPainted] = useState(false);
  const [hero, setHero] = useState<"wait" | "solid" | "missing">("wait");
  const solid = hero === "solid";
  const shownAt = useRef(0);
  const turn = useSharedValue(0.5);
  const lift = useSharedValue(0);

  useEffect(() => {
    const settle = (as: "solid" | "missing") => setHero((now) => (now === "wait" ? as : now));
    loadTurn("hero").then(() => settle("solid"), () => settle("missing"));
    const timer = setTimeout(() => settle("missing"), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!painted || hero === "wait") return;
    shownAt.current = Date.now();
    if (still || hero === "missing") return;
    turn.set(withSequence(withTiming(1, { duration: 240, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 300, easing: Easing.inOut(Easing.quad) }), withSpring(0.5, { damping: 12, stiffness: 150 })));
    lift.set(withSequence(withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 420, easing: Easing.inOut(Easing.quad) })));
  }, [painted, hero, still, turn, lift]);

  useEffect(() => {
    if (!ready || !painted || hero === "wait") return;
    const timer = setTimeout(onFinish, Math.max(SETTLE_MS, MIN_VISIBLE_MS - (Date.now() - shownAt.current)));
    return () => clearTimeout(timer);
  }, [ready, painted, hero, onFinish]);

  const moving = useAnimatedStyle(() => ({ transform: [{ scale: 1 + lift.value * 0.09 }] }));

  return (
    <Animated.View exiting={seamless ? undefined : FadeOut.duration(240)} style={[StyleSheet.absoluteFill, styles.page]} accessible accessibilityLabel="SinoTicket">
      <StatusBar style="dark" />
      <Animated.View style={moving}>
        {/* The launch picture stays underneath until the turning one has been drawn. */}
        <Image
          source={require("@/assets/icons/splash.png")}
          fadeDuration={0}
          onLoadEnd={() => requestAnimationFrame(() => {
            hideNativeSplash();
            setPainted(true);
          })}
          style={[styles.still, solid && painted && styles.gone]}
        />
        {solid && (
          <View style={{ position: "absolute", left: (NATIVE_WIDTH - WIDTH) / 2 - splashFit.x * WIDTH, top: (NATIVE_WIDTH - HEIGHT) / 2 - splashFit.y * HEIGHT }}>
            <Spin3D name="hero" width={WIDTH} progress={turn} />
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: "center", justifyContent: "center", backgroundColor: papers.azur },
  still: { width: NATIVE_WIDTH, height: NATIVE_WIDTH },
  gone: { opacity: 0 },
});

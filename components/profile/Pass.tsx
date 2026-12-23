import { PosterText, PosterTitle } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Ink, usePortrait } from "@/components/ui/Print";
import { Txt } from "@/components/ui/Txt";
import { OnPaper, useTheme } from "@/context/ThemeContext";
import { useTilt } from "@/hooks/useTilt";
import { INK, papers } from "@/theme/tokens";
import { Canvas } from "@shopify/react-native-skia";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";

const PAD = 20;
const FACE = { width: 104, height: 128 };
/** Room for the slot that the strap goes through. */
const SLOT = 42;
/** The strap goes on above the screen; this is how far up it is held. */
const HOOK = -320;

type Fact = { count: number; label: string };

type Props = {
  name: string;
  email?: string | null;
  photo?: string | null;
  facts: Fact[];
  width: number;
  onPress: () => void;
};

/** Your pass: it hangs from the top of the screen, and swings a little when you tilt the phone. */
export function Pass({ name, email, photo, facts, width, onPress }: Props) {
  const { c, isDark } = useTheme();
  const metal = isDark ? "#8E8B99" : INK;
  const { t } = useTranslation();
  const tilt = useTilt();
  const portrait = usePortrait(photo);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.x.value * -1.5}deg` }] }));

  const words = width - PAD * 2 - FACE.width - 16;
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
  const said = facts.map((fact) => `${fact.count} ${fact.label}`);

  return (
    <Animated.View style={[{ width, transformOrigin: [width / 2, HOOK, 0] }, swing]}>
      <View pointerEvents="none" style={[styles.strap, { left: width / 2 - 13 }]} />
      <Press onPress={onPress} give={0.985} accessibilityLabel={[name, email, ...said, t("profile.edit")].filter(Boolean).join(", ")} style={styles.pass}>
        <View style={[styles.slot, { backgroundColor: c.ground }]} />
        <OnPaper paper="azur">
          <View style={styles.top}>
            <View style={[styles.face, !portrait && styles.faceless]}>
              {portrait ? (
                <Canvas style={FACE}>
                  <Ink print={portrait} width={FACE.width} height={FACE.height} />
                </Canvas>
              ) : (
                <PosterText cap={44} cut={initials.length > 1 ? 75 : 116}>
                  {initials || "?"}
                </PosterText>
              )}
            </View>
            <View style={styles.words}>
              <PosterTitle width={words} maxHeight={92} maxLines={3} maxCap={46}>
                {name}
              </PosterTitle>
              {email ? (
                <Txt size="small" weight="semi" numberOfLines={1} ellipsizeMode="middle">
                  {email}
                </Txt>
              ) : null}
            </View>
          </View>
          {facts.length > 0 && (
            <View style={styles.facts}>
              {facts.map((fact) => (
                <View key={fact.label} style={styles.fact}>
                  <PosterText cap={22} cut={116}>
                    {String(fact.count)}
                  </PosterText>
                  <Txt size="small" weight="semi">
                    {fact.label}
                  </Txt>
                </View>
              ))}
            </View>
          )}
        </OnPaper>
      </Press>
      {/* The clip lies over the edge of the card and goes through the slot. */}
      <View pointerEvents="none" style={[styles.clip, { left: width / 2 - 6, backgroundColor: metal }]} />
      <View pointerEvents="none" style={[styles.crimp, { left: width / 2 - 16, backgroundColor: metal }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strap: { position: "absolute", width: 26, bottom: "100%", marginBottom: 14, height: 900, backgroundColor: papers.soleil },
  crimp: { position: "absolute", top: -22, width: 32, height: 13, borderRadius: 4 },
  clip: { position: "absolute", top: -14, width: 12, height: 38, borderRadius: 6 },
  pass: { backgroundColor: papers.azur, borderRadius: 24, borderCurve: "continuous", paddingTop: SLOT, paddingHorizontal: PAD, paddingBottom: PAD },
  slot: { position: "absolute", top: 14, alignSelf: "center", width: 58, height: 14, borderRadius: 7 },
  top: { flexDirection: "row", gap: 16 },
  face: { ...FACE, borderRadius: 12, borderCurve: "continuous", overflow: "hidden" },
  faceless: { backgroundColor: "rgba(22,20,26,0.14)", alignItems: "center", justifyContent: "center" },
  words: { flex: 1, justifyContent: "center", gap: 12 },
  facts: { flexDirection: "row", gap: 28, marginTop: 18 },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
});

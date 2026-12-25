import { body, ratio } from "@/assets/3d";
import { Icon } from "@/components/ui/Icon";
import { Picture } from "@/components/ui/Picture";
import { PosterText, PosterTitle } from "@/components/ui/PosterTitle";
import { Ink, usePortrait } from "@/components/ui/Print";
import { Txt } from "@/components/ui/Txt";
import { OnPaper } from "@/context/ThemeContext";
import { INK, papers } from "@/theme/tokens";
import { Canvas, Group, rect, rrect } from "@shopify/react-native-skia";
import { StyleSheet, View } from "react-native";

export type Fact = { count: number; label: string };

type Props = {
  name: string;
  email?: string | null;
  photo?: string | null;
  facts?: Fact[];
  /** What this person may do here: "Admin", "User". */
  role?: string;
  /** What stands there in pale ink until there is a name and an address. */
  blank?: { name: string; email: string };
  /** Width of the card. The strap goes on above it, up to `PASS_STRAP` times this width. */
  width: number;
  onReady?: () => void;
};

const card = body.pass;
const across = card.right - card.left;
/** Height of the card for a width of 1. */
export const PASS_HEIGHT = (card.bottom - card.top) / across / ratio.pass;
export const PASS_STRAP = card.top / across / ratio.pass;
/** The sizes below belong to a card of this width. */
const DRAWN = 362;

/**
 * The member's pass: a card of thick paper on a woven strap. Card, hook and strap are a 3D picture
 * (design/3d/objects.py), and what is printed on the card is written here.
 */
export function PassCard({ name, email, photo, facts = [], role, blank, width, onReady }: Props) {
  const portrait = usePortrait(photo);
  const k = width / DRAWN;
  const full = facts.length > 0 || !!role;
  const face = full ? { width: 94 * k, height: 114 * k } : { width: 104 * k, height: 126 * k };
  const corner = 11 * k;
  const pad = 21 * k;
  const words = width - pad * 2 - face.width - 16 * k;
  const picture = width / across;

  const typed = name.trim();
  const initials = typed.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("");

  return (
    <View style={{ width, height: width * PASS_HEIGHT }}>
      <Picture name="pass" width={picture} onReady={onReady} style={{ position: "absolute", left: -card.left * picture, top: (-card.top * picture) / ratio.pass }} />
      <OnPaper paper="soleil">
        <View style={[styles.printed, { paddingTop: 48 * k, paddingHorizontal: pad, paddingBottom: (full ? 18 : 24) * k, gap: 13 * k }]}>
          <View style={[styles.top, { gap: 16 * k }]}>
            <View style={[face, styles.face, { borderRadius: corner }, !portrait && styles.faceless]}>
              {portrait ? (
                // Its corners are cut in here, with a hair of room around, so that the edge stays smooth on a card that hangs at an angle.
                <Canvas style={{ width: face.width + 2, height: face.height + 2, margin: -1 }}>
                  <Group transform={[{ translateX: 1 }, { translateY: 1 }]} clip={rrect(rect(0, 0, face.width, face.height), corner, corner)}>
                    <Ink print={portrait} width={face.width} height={face.height} />
                  </Group>
                </Canvas>
              ) : initials ? (
                <PosterText cap={(full ? 40 : 44) * k} cut={initials.length > 1 ? 75 : 116}>
                  {initials}
                </PosterText>
              ) : (
                <View style={styles.pale}>
                  <Icon name="user" size={46 * k} />
                </View>
              )}
            </View>
            <View style={{ width: words, gap: 12 * k }}>
              <PosterTitle width={words} maxHeight={(full ? 80 : 92) * k} maxLines={3} maxCap={46 * k} style={!typed && styles.pale}>
                {typed || blank?.name || " "}
              </PosterTitle>
              {(email || blank) && (
                <Txt weight="semi" numberOfLines={1} ellipsizeMode="middle" allowFontScaling={false} style={[{ fontSize: 14 * k, lineHeight: 19 * k }, !email && styles.pale]}>
                  {email || blank?.email}
                </Txt>
              )}
            </View>
          </View>
          {full && (
            <View style={[styles.facts, { gap: 28 * k }]}>
              {facts.map((fact) => (
                <View key={fact.label} style={[styles.fact, { gap: 8 * k }]}>
                  <PosterText cap={21 * k} cut={116}>
                    {String(fact.count)}
                  </PosterText>
                  <Txt weight="semi" allowFontScaling={false} style={{ fontSize: 14 * k, lineHeight: 19 * k }}>
                    {fact.label}
                  </Txt>
                </View>
              ))}
              {role && (
                <View style={[styles.role, facts.length > 0 && styles.last, { borderRadius: 13 * k, height: 26 * k, paddingHorizontal: 11 * k }]}>
                  <Txt weight="bold" color={papers.soleil} allowFontScaling={false} style={{ fontSize: 14 * k, lineHeight: 19 * k }}>
                    {role}
                  </Txt>
                </View>
              )}
            </View>
          )}
        </View>
      </OnPaper>
    </View>
  );
}

const styles = StyleSheet.create({
  printed: { flex: 1, justifyContent: "center" },
  top: { flexDirection: "row", alignItems: "center" },
  face: { borderCurve: "continuous" },
  faceless: { backgroundColor: "rgba(22,20,26,0.13)", alignItems: "center", justifyContent: "center" },
  pale: { opacity: 0.32 },
  facts: { flexDirection: "row", alignItems: "center" },
  role: { backgroundColor: INK, justifyContent: "center" },
  last: { marginLeft: "auto" },
  fact: { flexDirection: "row", alignItems: "center" },
});

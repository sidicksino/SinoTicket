import { ratio, type PictureName } from "@/assets/3d";
import { Picture } from "@/components/ui/Picture";
import { Press } from "@/components/ui/Press";
import { Txt } from "@/components/ui/Txt";
import { useTheme } from "@/context/ThemeContext";
import { KINDS, type Kind } from "@/lib/events";
import { GUTTER } from "@/theme/tokens";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";

const PLATE = 46;

/** Height of each object, and how far its foot is from the bottom of the button. */
const OBJECT: Record<Kind, { name: PictureName; height: number; foot: number }> = {
  All: { name: "roll", height: 58, foot: 0 },
  Music: { name: "cat-music", height: 54, foot: 4 },
  Sports: { name: "cat-sports", height: 42, foot: 6 },
  Cultural: { name: "cat-cultural", height: 53, foot: 5 },
  Business: { name: "cat-business", height: PLATE, foot: 0 },
  Fashion: { name: "cat-fashion", height: 55, foot: 3 },
};

/** What kind of event: a real object stands on each button, in the colour its posters are printed on. */
export function KindChips({ value, onChange }: { value: Kind; onChange: (kind: Kind) => void }) {
  const { t } = useTranslation();
  const { c } = useTheme();
  const row = useRef<ScrollViewInstance>(null);
  // "See all events" on an empty page also chooses "All". Its button may be out of sight by then.
  useEffect(() => {
    if (value === "All") row.current?.scrollTo({ x: 0 });
  }, [value]);
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.scroller} accessibilityRole="radiogroup">
      {KINDS.map((kind) => {
        const on = kind === value;
        const object = OBJECT[kind];
        return (
          <Press key={kind} feel="tick" give={0.95} onPress={() => onChange(kind)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t(`category.${kind}`)} style={styles.chip}>
            <View style={[styles.plate, { backgroundColor: on ? c.solid : c.panel }]} />
            <Picture name={object.name} width={object.height * ratio[object.name]} style={{ marginLeft: 11, marginBottom: object.foot }} />
            <Txt size="small" weight="semi" color={on ? c.onSolid : c.text} style={styles.label}>
              {t(`category.${kind}`)}
            </Txt>
          </Press>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0, overflow: "visible" },
  row: { paddingHorizontal: GUTTER, gap: 8 },
  chip: { height: 62, flexDirection: "row", alignItems: "flex-end" },
  plate: { position: "absolute", left: 0, right: 0, bottom: 0, height: PLATE, borderRadius: 15, borderCurve: "continuous" },
  label: { height: PLATE, lineHeight: PLATE, paddingLeft: 8, paddingRight: 15 },
});

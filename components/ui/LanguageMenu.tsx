import { useTheme } from "@/context/ThemeContext";
import { getCurrentLanguage, getSupportedLanguages, setAppLanguage } from "@/i18n";
import { languageNames } from "@/i18n/resources";
import { tick } from "@/lib/haptics";
import { GUTTER, radius } from "@/theme/tokens";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** Height of the button, for the page that leaves room for it. */
export const LANGUAGE_BUTTON = 44;

/**
 * One small button in the corner of a page, and under it the list of languages.
 *
 * It covers the whole page, so that a touch beside the list closes it. Closed, only the button takes touches.
 * A new language in `i18n/resources.ts` appears here by itself.
 */
export function LanguageMenu({ top }: { top: number }) {
  const { c } = useTheme();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const language = getCurrentLanguage();
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setOpen(false);
      return true;
    });
    return () => back.remove();
  }, [open]);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {open && <Pressable accessibilityLabel={t("common.close")} accessibilityRole="button" onPress={close} style={StyleSheet.absoluteFill} />}
      <Press
        onPress={() => setOpen(!open)}
        feel="tick"
        give={0.94}
        hitSlop={10}
        accessibilityLabel={`${t("profile.language")}: ${languageNames[language]}`}
        accessibilityState={{ expanded: open }}
        style={[styles.button, { top, backgroundColor: c.panel }]}
      >
        <Icon name="globe" size={19} color={c.text} />
        <Txt size="small" weight="semi" maxFontSizeMultiplier={1.15}>
          {language.toUpperCase()}
        </Txt>
      </Press>
      {open && (
        <Animated.View
          entering={FadeIn.duration(110)}
          exiting={FadeOut.duration(90)}
          accessibilityRole="radiogroup"
          accessibilityLabel={t("profile.language")}
          style={[styles.list, { top: top + LANGUAGE_BUTTON + 8, backgroundColor: c.panel }]}
        >
          {getSupportedLanguages().map((one, i) => (
            <Pressable
              key={one}
              accessibilityRole="radio"
              accessibilityState={{ checked: one === language }}
              accessibilityLabel={languageNames[one]}
              onPress={() => {
                close();
                if (one === language) return;
                tick();
                void setAppLanguage(one);
              }}
              style={({ pressed }) => [styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.hollow }, pressed && { backgroundColor: c.hollow }]}
            >
              <Txt weight={one === language ? "semi" : "medium"} style={{ flex: 1 }}>
                {languageNames[one]}
              </Txt>
              {one === language && <Icon name="check" size={18} color={c.text} />}
            </Pressable>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    right: GUTTER,
    height: LANGUAGE_BUTTON,
    paddingHorizontal: 14,
    borderRadius: LANGUAGE_BUTTON / 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  list: { position: "absolute", right: GUTTER, minWidth: 184, borderRadius: radius.control, borderCurve: "continuous", overflow: "hidden" },
  row: { minHeight: 50, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12 },
});

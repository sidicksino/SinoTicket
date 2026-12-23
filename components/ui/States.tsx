import type { PictureName } from "@/assets/3d";
import { useTheme } from "@/context/ThemeContext";
import { radius } from "@/theme/tokens";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Picture } from "./Picture";
import { PosterTitle } from "./PosterTitle";
import { Txt } from "./Txt";

type NothingProps = {
  picture?: PictureName;
  pictureWidth?: number;
  /** Something of its own instead of a picture. */
  art?: ReactNode;
  title: string;
  text: string;
  action?: { label: string; onPress: () => void; icon?: IconName };
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** An empty page: what will be here, and the way to fill it. */
export function Nothing({ picture, pictureWidth = 190, art, title, text, action, children, style }: NothingProps) {
  const { width } = useWindowDimensions();
  const block = Math.min(width - 96, 300);
  return (
    <View style={[styles.nothing, style]}>
      {art ?? (picture && <Picture name={picture} width={pictureWidth} />)}
      <PosterTitle width={block} maxHeight={96} maxLines={2}>
        {title}
      </PosterTitle>
      <Txt tone="soft" align="center" style={{ maxWidth: 310 }}>
        {text}
      </Txt>
      {action && <Button label={action.label} onPress={action.onPress} icon={action.icon} style={{ marginTop: 6 }} />}
      {children}
    </View>
  );
}

/** Loading went wrong and there is nothing to show. */
export function Failed({ onRetry, text }: { onRetry?: () => void; text?: string }) {
  const { t } = useTranslation();
  return (
    <Nothing
      picture="megaphone"
      pictureWidth={150}
      title={t("states.failedTitle")}
      text={text ?? t("states.failedText")}
      action={onRetry && { label: t("common.retry"), onPress: onRetry, icon: "retry" }}
    />
  );
}

/** A line of notice that belongs to the page: offline, saved copy, warning. */
export function Note({ icon, children, tone = "soft", style }: { icon: IconName; children: string; tone?: "soft" | "warn" | "bad" | "ok"; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="alert" style={[styles.note, { backgroundColor: c.panel }, style]}>
      <Icon name={icon} size={18} color={c[tone]} />
      <Txt size="small" weight="medium" tone={tone} style={{ flex: 1 }}>
        {children}
      </Txt>
    </View>
  );
}

/** A grey shape that breathes where something is about to appear. */
export function Bone({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const still = useReducedMotion();
  const p = useSharedValue(1);
  useEffect(() => {
    if (!still) p.set(withRepeat(withTiming(0.5, { duration: 850 }), -1, true));
  }, [p, still]);
  const breathe = useAnimatedStyle(() => ({ opacity: p.value }));
  return <Animated.View style={[{ backgroundColor: c.hollow, borderRadius: radius.control, borderCurve: "continuous" }, style, breathe]} />;
}

const styles = StyleSheet.create({
  nothing: { alignItems: "center", justifyContent: "center", gap: 16, paddingHorizontal: 32, paddingVertical: 24 },
  note: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 13, borderCurve: "continuous" },
});

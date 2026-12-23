import { InTheHouse, OnPaper, useTheme } from "@/context/ThemeContext";
import { GUTTER, type Paper } from "@/theme/tokens";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RoundButton } from "./Button";
import { Txt } from "./Txt";

type ScreenProps = {
  children: ReactNode;
  /** The whole page is a sheet of this paper. */
  paper?: Paper;
  /** The page is the dark auditorium. Without paper or house it is the neutral hall of the theme. */
  house?: boolean;
  /** Colour of the clock and battery, when the top of the page differs from the rest. */
  bar?: "light" | "dark";
  style?: StyleProp<ViewStyle>;
  onLayout?: ViewProps["onLayout"];
};

function Sheet({ children, bar, style, onLayout }: Omit<ScreenProps, "paper" | "house">) {
  const { c, isDark } = useTheme();
  const focused = useIsFocused();
  return (
    <View onLayout={onLayout} style={[styles.fill, { backgroundColor: c.ground }, style]}>
      {focused && <StatusBar style={bar ?? (isDark ? "light" : "dark")} />}
      {children}
    </View>
  );
}

export function Screen({ paper, house, ...rest }: ScreenProps) {
  if (paper) return <OnPaper paper={paper}><Sheet {...rest} /></OnPaper>;
  if (house) return <InTheHouse><Sheet {...rest} /></InTheHouse>;
  return <Sheet {...rest} />;
}

type TopBarProps = {
  title?: ReactNode;
  right?: ReactNode;
  onBack?: () => void;
  /** A cross instead of an arrow: for pages that slide up. */
  cross?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Back button, a short title, and room for one action. Keeps clear of the notch by itself. */
export function TopBar({ title, right, onBack, cross, style }: TopBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 6 }, style]}>
      <RoundButton
        icon={cross ? "close" : "back"}
        label={cross ? t("common.close") : t("common.back")}
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/")))}
      />
      <View style={styles.title}>
        {typeof title === "string" ? (
          <Txt weight="semi" align="center" numberOfLines={1} accessibilityRole="header">
            {title}
          </Txt>
        ) : (
          title
        )}
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: GUTTER - 4, paddingBottom: 8, gap: 10 },
  title: { flex: 1 },
  right: { minWidth: 44, minHeight: 44, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8 },
});

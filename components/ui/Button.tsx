import { useTheme } from "@/context/ThemeContext";
import { papers, radius } from "@/theme/tokens";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Holes } from "./Holes";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

type Props = {
  label: string;
  onPress?: () => void;
  /** solid: the one thing to do here. quiet: everything else. */
  kind?: "solid" | "quiet";
  icon?: IconName;
  /** Small buttons sit next to something, tall ones close a page. */
  small?: boolean;
  danger?: boolean;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

export function Button({ label, onPress, kind = "solid", icon, small, danger, loading, disabled, style, accessibilityHint }: Props) {
  const { c } = useTheme();
  const solid = kind === "solid";
  const back = solid ? c.solid : "transparent";
  const front = solid ? c.onSolid : danger ? c.alarm : c.text;
  const edge = solid ? back : danger ? c.alarm : c.line;

  return (
    <Press
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[
        styles.box,
        small ? styles.small : styles.tall,
        { backgroundColor: back, borderColor: edge, opacity: disabled ? 0.38 : 1 },
        style,
      ]}
    >
      {loading ? (
        <Holes color={front} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={small ? 18 : 20} color={front} />}
          <Txt size={small ? "small" : "body"} weight="semi" color={front} numberOfLines={1}>
            {label}
          </Txt>
        </View>
      )}
    </Press>
  );
}

/** Words you can press, in the middle of a page. */
export function TextLink({ label, onPress, disabled, size = "small", style }: { label: string; onPress?: () => void; disabled?: boolean; size?: "small" | "body"; style?: StyleProp<ViewStyle> }) {
  return (
    <Press onPress={onPress} disabled={disabled} hitSlop={12} accessibilityLabel={label} style={[{ alignSelf: "center" }, style]}>
      <Txt size={size} weight="semi" style={{ textDecorationLine: disabled ? "none" : "underline" }}>
        {label}
      </Txt>
    </Press>
  );
}

/** A round button with only an icon. It always needs a spoken label. */
export function RoundButton({ icon, label, onPress, back, front, size = 44, badge }: { icon: IconName; label: string; onPress?: () => void; back?: string; front?: string; size?: number; badge?: boolean }) {
  const { c } = useTheme();
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={label}
      give={0.9}
      hitSlop={6}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: back ?? c.panel }}
    >
      <Icon name={icon} size={size * 0.48} color={front ?? c.text} />
      {badge && <View style={[styles.badge, { borderColor: back ?? c.panel }]} />}
    </Press>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderRadius: radius.control, borderCurve: "continuous" },
  tall: { minHeight: 56, paddingHorizontal: 22, paddingVertical: 14 },
  small: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  badge: { position: "absolute", top: 9, right: 10, width: 11, height: 11, borderRadius: 6, borderWidth: 2, backgroundColor: papers.tomate },
});

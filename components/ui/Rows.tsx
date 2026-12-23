import { useTheme } from "@/context/ThemeContext";
import { radius } from "@/theme/tokens";
import { Children, Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** Lines that belong together, on one sheet. */
export function Rows({ title, children }: { title?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {title && (
        <Txt size="small" weight="semi" tone="soft" accessibilityRole="header" style={{ marginLeft: 4 }}>
          {title}
        </Txt>
      )}
      <View style={[styles.sheet, { backgroundColor: c.panel }]}>
        {Children.toArray(children).map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={[styles.line, { backgroundColor: c.line }]} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  label: string;
  /** A short fact at the end of the line. */
  value?: string;
  /** Leads somewhere: another page, or out of the app. */
  onPress?: () => void;
  out?: boolean;
  accessibilityLabel?: string;
  /** A control at the end of the line, instead of a fact and an arrow. */
  children?: ReactNode;
};

export function Row({ label, value, onPress, out, accessibilityLabel, children }: RowProps) {
  const { c } = useTheme();
  const inside = (
    <>
      <Txt weight="medium" numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </Txt>
      {children}
      {value ? (
        <Txt size="small" weight="semi" tone="soft" numberOfLines={1}>
          {value}
        </Txt>
      ) : null}
      {onPress && <Icon name={out ? "out" : "next"} size={18} color={c.faint} />}
    </>
  );
  if (!onPress) return <View style={styles.row}>{inside}</View>;
  return (
    <Press onPress={onPress} give={0.985} accessibilityRole={out ? "link" : "button"} accessibilityLabel={accessibilityLabel ?? [label, value].filter(Boolean).join(", ")} style={styles.row}>
      {inside}
    </Press>
  );
}

const styles = StyleSheet.create({
  sheet: { borderRadius: radius.panel, borderCurve: "continuous" },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 14, paddingLeft: 18, paddingRight: 14, paddingVertical: 8 },
  line: { height: StyleSheet.hairlineWidth * 2, marginLeft: 18 },
});

import { useTheme } from "@/context/ThemeContext";
import { tick } from "@/lib/haptics";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Icon, type IconName } from "./Icon";
import { Txt } from "./Txt";

type Option<T extends string> = {
  value: T;
  label: string;
  /** Read aloud when the label is only an abbreviation. */
  spoken?: string;
  icon?: IconName;
};

type Props<T extends string> = {
  /** What is being chosen, for screen readers. */
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
};

/** Two or three choices side by side, one of them inked. */
export function Segments<T extends string>({ label, options, value, onChange, style }: Props<T>) {
  const { c } = useTheme();
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const [width, setWidth] = useState(0);
  const cell = width / options.length;
  const at = useSharedValue(index);

  useEffect(() => {
    at.set(withSpring(index, { damping: 24, stiffness: 320, mass: 0.7 }));
  }, [at, index]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * cell }] }));

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.track, { backgroundColor: c.hollow }, style]}>
      <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && <Animated.View style={[styles.thumb, { width: cell, backgroundColor: c.solid }, thumb]} />}
        {options.map((option) => {
          const on = option.value === value;
          const front = on ? c.onSolid : c.text;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={option.spoken ?? option.label}
              hitSlop={{ top: 6, bottom: 6 }}
              onPress={() => {
                if (on) return;
                tick();
                onChange(option.value);
              }}
              style={styles.cell}
            >
              {option.icon && <Icon name={option.icon} size={16} color={front} />}
              <Txt size="small" weight="semi" color={front} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {option.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: 13, borderCurve: "continuous", padding: 3 },
  row: { flexDirection: "row" },
  thumb: { position: "absolute", top: 0, bottom: 0, left: 0, borderRadius: 10, borderCurve: "continuous" },
  cell: { flex: 1, minWidth: 44, minHeight: 34, paddingHorizontal: 5, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" },
});

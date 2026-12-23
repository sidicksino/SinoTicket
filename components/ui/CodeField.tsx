import { useTheme } from "@/context/ThemeContext";
import { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { Icon } from "./Icon";
import { PosterText } from "./PosterTitle";
import { Txt } from "./Txt";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Called with the whole code as soon as the last digit is there. */
  onFilled?: (code: string) => void;
  error?: string;
  length?: number;
  editable?: boolean;
};

/** Six cells, one real field on top of them: pasting and "from Messages" keep working. */
export function CodeField({ label, value, onChange, onFilled, error, length = 6, editable = true }: Props) {
  const { c } = useTheme();
  const still = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!error || still) return;
    shake.set(withSequence(withTiming(-7, { duration: 45 }), withRepeat(withTiming(7, { duration: 70 }), 4, true), withTiming(0, { duration: 60 })));
  }, [error, shake, still]);
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  return (
    <View style={styles.group}>
      <Txt size="small" weight="semi" style={styles.inset}>
        {label}
      </Txt>
      <Animated.View style={shaking}>
        <View style={styles.cells} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {Array.from({ length }, (_, i) => {
            const here = focused && i === Math.min(value.length, length - 1);
            return (
              <View key={i} style={[styles.cell, { backgroundColor: c.panel, borderColor: error ? c.bad : here ? c.text : "transparent" }]}>
                {value[i] && <PosterText cap={23} cut={95}>{value[i]}</PosterText>}
              </View>
            );
          })}
        </View>
        <TextInput
          value={value}
          onChangeText={(typed) => {
            const code = typed.replace(/\D/g, "").slice(0, length);
            onChange(code);
            if (code.length === length && code !== value) onFilled?.(code);
          }}
          editable={editable}
          autoFocus
          caretHidden
          contextMenuHidden={false}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          accessibilityLabel={label}
          accessibilityHint={error}
          selectionColor="transparent"
          underlineColorAndroid="transparent"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[StyleSheet.absoluteFill, styles.input]}
        />
      </Animated.View>
      {error && (
        <View style={[styles.inset, styles.note]}>
          <Icon name="alert" size={15} color={c.alarm} weight={2.6} />
          <Txt size="caption" weight="semi" tone="alarm" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
            {error}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  inset: { marginHorizontal: 2 },
  cells: { flexDirection: "row", gap: 8 },
  cell: { flex: 1, height: 58, borderRadius: 14, borderCurve: "continuous", borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  input: { color: "transparent", backgroundColor: "transparent", fontSize: 8, padding: 0 },
  note: { flexDirection: "row", alignItems: "center", gap: 6 },
});

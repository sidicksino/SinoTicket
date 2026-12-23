import { useTheme } from "@/context/ThemeContext";
import { radius } from "@/theme/tokens";
import { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { PosterText } from "./PosterTitle";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Called with the whole code as soon as the last digit is there. */
  onFilled?: (code: string) => void;
  /** Turns the frame red and shakes it. The words themselves belong next to it. */
  error?: string;
  length?: number;
  editable?: boolean;
};

/** One card with a cell for every digit, and one real field on top of it: pasting and "from Messages" keep working. */
export function CodeField({ label, value, onChange, onFilled, error, length = 6, editable = true }: Props) {
  const { c } = useTheme();
  const still = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [width, setWidth] = useState(0);

  const shake = useSharedValue(0);
  useEffect(() => {
    if (!error || still) return;
    shake.set(withSequence(withTiming(-7, { duration: 45 }), withRepeat(withTiming(7, { duration: 70 }), 4, true), withTiming(0, { duration: 60 })));
  }, [error, shake, still]);
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  // The same ring as on the lines of a form: it goes to the cell that is next.
  const cell = width / length;
  const at = useSharedValue(0);
  useEffect(() => at.set(withTiming(Math.min(value.length, length - 1), { duration: 130, easing: Easing.out(Easing.cubic) })), [at, value.length, length]);
  const around = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * cell }] }));

  return (
    <Animated.View style={shaking}>
      <View
        style={[styles.card, { backgroundColor: c.panel }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {Array.from({ length }, (_, i) => (
          <View key={i} style={[styles.cell, i > 0 && { borderLeftWidth: 1, borderLeftColor: c.line }]}>
            {value[i] && <PosterText cap={26} cut={95}>{value[i]}</PosterText>}
          </View>
        ))}
        {error ? (
          <View style={[styles.ring, { width, borderColor: c.bad }]} />
        ) : (
          focused && value.length < length && <Animated.View style={[styles.ring, { width: cell, borderColor: c.text }, around]} />
        )}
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
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", height: 64, borderRadius: radius.control, borderCurve: "continuous" },
  cell: { flex: 1, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", top: 0, bottom: 0, left: 0, borderWidth: 2, borderRadius: radius.control, borderCurve: "continuous" },
  input: { color: "transparent", backgroundColor: "transparent", fontSize: 8, padding: 0 },
});

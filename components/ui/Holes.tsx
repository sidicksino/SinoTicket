import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";

function Hole({ index, size, color }: { index: number; size: number; color: string }) {
  const still = useReducedMotion();
  const p = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    p.set(withDelay(index * 140, withRepeat(withSequence(withTiming(0.35, { duration: 280 }), withTiming(1, { duration: 280 }), withTiming(1, { duration: 280 })), -1)));
  }, [index, p, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: p.value }] }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

/** Waiting: the three holes of the ticket being punched one after the other. */
export function Holes({ color, size = 9, label }: { color: string; size?: number; label?: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={{ flexDirection: "row", gap: size * 0.75, alignItems: "center", justifyContent: "center", minHeight: 23 }}>
      {[0, 1, 2].map((i) => (
        <Hole key={i} index={i} size={size} color={color} />
      ))}
    </View>
  );
}

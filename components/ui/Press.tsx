import { tap, tick } from "@/lib/haptics";
import type { ReactNode } from "react";
import { Pressable, type Insets, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, "children" | "style"> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far it gives way under the finger. 1 for none. */
  give?: number;
  feel?: "tap" | "tick" | "none";
  hitSlop?: number | Insets;
};

/** Everything you can press: it gives way a little, and you feel it. */
export function Press({ children, style, give = 0.97, feel = "tap", onPress, disabled, ...rest }: Props) {
  const down = useSharedValue(0);
  const moving = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * (1 - give) }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        down.set(withTiming(1, { duration: 90 }));
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        down.set(withSpring(0, { damping: 14, stiffness: 320, mass: 0.5 }));
        rest.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (feel === "tap") tap();
        if (feel === "tick") tick();
        onPress?.(e);
      }}
      style={[style, moving]}
    >
      {children}
    </AnimatedPressable>
  );
}

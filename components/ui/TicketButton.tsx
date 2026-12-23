import { useTheme } from "@/context/ThemeContext";
import { tap } from "@/lib/haptics";
import { ticketPath } from "@/theme/ticketPath";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Holes } from "./Holes";
import { Txt } from "./Txt";

const HEIGHT = 62;

type Props = {
  label: string;
  /** What it costs. Printed on the stub. */
  aside: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Colour of the stub and of what is printed on it. By default the same as the rest. */
  stub?: string;
  stubFront?: string;
  stubWidth?: number;
};

/** The button that buys something is a ticket: the price is on the stub, and pressing pulls at it. */
export function TicketButton({ label, aside, onPress, loading, disabled, stub, stubFront, stubWidth = 128 }: Props) {
  const { c } = useTheme();
  const back = c.solid;
  const front = c.onSolid;
  const [width, setWidth] = useState(0);
  const pull = useSharedValue(0);
  const stubStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pull.value * 3 }, { rotate: `${pull.value * 3.2}deg` }],
  }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pull.value * 0.008 }] }));
  const split = width - stubWidth;
  const shape = { width, height: HEIGHT, split, corner: 16, bite: 8, hole: 4.4 };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${aside}`}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onPressIn={() => pull.set(withTiming(1, { duration: 110 }))}
      onPressOut={() => pull.set(withSpring(0, { damping: 11, stiffness: 260, mass: 0.6 }))}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={{ height: HEIGHT, opacity: disabled ? 0.4 : 1 }}
    >
      {width > 0 && (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, stubStyle, { transformOrigin: [split, HEIGHT, 0] }]}>
            <Svg width={width} height={HEIGHT}>
              <Path d={ticketPath({ ...shape, part: "stub" })} fill={stub ?? back} />
            </Svg>
            <View style={[styles.stub, { left: split + 8 }]}>
              <Txt size="body" weight="bold" color={stubFront ?? front} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.figures}>
                {aside}
              </Txt>
            </View>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, bodyStyle]}>
            <Svg width={width} height={HEIGHT}>
              <Path d={ticketPath({ ...shape, part: "main" })} fill={back} />
            </Svg>
            <View style={[styles.main, { width: split - 8 }]}>
              {loading ? (
                <Holes color={front} />
              ) : (
                <Txt size="lead" weight="semi" color={front} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {label}
                </Txt>
              )}
            </View>
          </Animated.View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  main: { position: "absolute", left: 0, top: 0, bottom: 0, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  stub: { position: "absolute", right: 12, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  figures: { fontVariant: ["tabular-nums"] },
});

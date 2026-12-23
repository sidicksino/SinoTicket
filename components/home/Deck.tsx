import { Poster } from "@/components/event/Poster";
import { priceLabel, type EventItem } from "@/lib/events";
import { longDay, time } from "@/lib/format";
import { GUTTER } from "@/theme/tokens";
import { tap } from "@/lib/haptics";
import { Link } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

const GAP = 14;
/** How far a poster turns away while it waits beside the one you are looking at. */
const TURN = 20;

function Leaf({ event, index, x, width, height }: { event: EventItem; index: number; x: SharedValue<number>; width: number; height: number }) {
  const { t } = useTranslation();
  const still = useReducedMotion();
  const down = useSharedValue(0);
  const step = width + GAP;

  const turned = useAnimatedStyle(() => {
    const press = 1 - down.value * 0.025;
    if (still) return { transform: [{ scale: press }] };
    // -1: still waiting on the right. 0: in front of you. 1: gone past on the left.
    const p = Math.max(-1, Math.min(1, x.value / step - index));
    return {
      transformOrigin: [p < 0 ? 0 : width, height / 2, 0],
      transform: [{ perspective: 900 }, { rotateY: `${p * -TURN}deg` }, { scale: press * (1 - Math.abs(p) * 0.05) }],
    };
  });

  return (
    <Animated.View style={turned}>
      <Link href={{ pathname: "/event/[id]", params: { id: event._id } }} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={[event.title, longDay(event.date), time(event.date), event.venue_id?.name, priceLabel(event, t)].filter(Boolean).join(", ")}
          onPressIn={() => down.set(withTiming(1, { duration: 110 }))}
          onPressOut={() => down.set(withSpring(0, { duration: 350, dampingRatio: 0.8 }))}
          onPress={tap}
        >
          <Link.AppleZoom>
            <View>
              <Poster event={event} width={width} height={height} />
            </View>
          </Link.AppleZoom>
        </Pressable>
      </Link>
    </Animated.View>
  );
}

/** The next events as posters standing side by side. They turn to face you as you go past. */
export function Deck({ events, width, height }: { events: EventItem[]; width: number; height: number }) {
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => x.set(e.contentOffset.x));
  return (
    <Animated.ScrollView
      horizontal
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={false}
      snapToInterval={width + GAP}
      decelerationRate="fast"
      disableIntervalMomentum
      contentContainerStyle={styles.row}
      style={styles.scroller}
    >
      {events.map((event, i) => (
        <Leaf key={event._id} event={event} index={i} x={x} width={width} height={height} />
      ))}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0, overflow: "visible" },
  row: { paddingHorizontal: GUTTER, gap: GAP },
});

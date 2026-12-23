import { pictures, ratio, type PictureName } from "@/assets/3d";
import { PosterText } from "@/components/ui/PosterTitle";
import { house, INK, type Paper } from "@/theme/tokens";
import { Image } from "expo-image";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, Keyframe } from "react-native-reanimated";

export type SeatState = "free" | "held" | "taken" | "mine";
export type SeatSpot = { id: string; number: number; state: SeatState };

/** Seats in a row, four on each side of the aisle. */
export const ACROSS = 8;
const AISLE = 0.55;
const FURTHEST = (ACROSS - 1 + AISLE) / 2;

/** Rows near the stage are further away from you, so they are smaller. */
const depth = (row: number) => 0.84 + 0.16 * Math.min(1, row / 7);
const pitchOf = (width: number) => width / (ACROSS + AISLE + 0.45);
export const rowHeight = (row: number, width: number) => pitchOf(width) * 1.08 * depth(row);

const SPRITE = ratio["seat-free"];
/** Where the back of the seat lies in its picture. */
const BACK = { top: 0.47, height: 0.39 };

const sitDown = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.86 }] },
  60: { opacity: 1, transform: [{ scale: 1.1 }], easing: Easing.bezier(0.23, 1, 0.32, 1) },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.bezier(0.23, 1, 0.32, 1) },
}).duration(220);

type Props = {
  row: number;
  width: number;
  paper: Paper;
  /** Seats of this row and their state, as "id:number:state id:number:state", so that only rows that changed are drawn again. */
  seats: string;
  onPress: (id: string) => void;
};

export const packSeats = (seats: SeatSpot[]) => seats.map((s) => `${s.id}:${s.number}:${s.state}`).join(" ");

export const Row = memo(function Row({ row, width, paper, seats, onPress }: Props) {
  const { t } = useTranslation();
  const spots = seats.split(" ").map((s) => s.split(":") as [string, string, SeatState]);
  const scale = depth(row);
  const pitch = pitchOf(width) * scale;
  const height = rowHeight(row, width);
  const across = pitch * 0.94;
  const tall = across / SPRITE;
  // A last row that isn't full sits in the middle.
  const first = Math.floor((ACROSS - spots.length) / 2);

  return (
    <View style={{ width, height }}>
      {spots.map(([id, number, state], i) => {
        const place = first + i;
        const d = place - (ACROSS - 1) / 2 + (place < ACROSS / 2 ? -AISLE / 2 : AISLE / 2);
        const side = d / FURTHEST;
        const open = state === "free" || state === "mine";
        const picture: PictureName = state === "held" ? "seat-held" : state === "taken" ? "seat-taken" : "seat-free";
        return (
          <Pressable
            key={id}
            disabled={!open}
            onPress={() => onPress(id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: state === "mine", disabled: !open }}
            accessibilityLabel={`${t("seats.seat", { number })}, ${t(`seats.${state}`)}`}
            style={[
              styles.spot,
              {
                left: width / 2 + d * pitch - pitch / 2,
                width: pitch,
                height,
                // The rows bend around the stage.
                transform: [{ translateY: -side * side * 9 * scale }, { rotate: `${-side * 4}deg` }],
              },
            ]}
          >
            {({ pressed }) => (
              <View style={[styles.sprite, { width: across, height: tall, left: (pitch - across) / 2, transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
                <Image source={pictures[picture]} style={StyleSheet.absoluteFill} />
                {state === "mine" && (
                  <Animated.View entering={sitDown} style={StyleSheet.absoluteFill}>
                    <Image source={pictures[`seat-mine-${paper}`]} style={StyleSheet.absoluteFill} />
                  </Animated.View>
                )}
                {open && (
                  <View style={[styles.number, { top: BACK.top * tall, height: BACK.height * tall }]}>
                    <PosterText cap={8.6 * scale + 0.4} cut={75} color={state === "mine" ? INK : house.text} label="">
                      {number}
                    </PosterText>
                  </View>
                )}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  spot: { position: "absolute", top: 0 },
  sprite: { position: "absolute", bottom: 0 },
  number: { position: "absolute", left: 0, right: 0, alignItems: "center", justifyContent: "center" },
});

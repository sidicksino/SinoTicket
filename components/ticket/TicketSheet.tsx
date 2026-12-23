import { Ink, usePrint } from "@/components/ui/Print";
import { OnPaper } from "@/context/ThemeContext";
import { papers, stubOf, type Paper } from "@/theme/tokens";
import { ticketPath } from "@/theme/ticketPath";
import { Canvas, Fill, Group, Path } from "@shopify/react-native-skia";
import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

export type Picture = { uri?: string | null; category?: string | null; seed?: string; top: number; melt?: number };

type Props = {
  width: number;
  height: number;
  /** Height of the stub at the bottom. */
  stub: number;
  paper: Paper;
  /** The photograph, printed from this height down to the tear line. */
  picture?: Picture;
  children?: ReactNode;
  /** What is printed on the stub. */
  foot?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

function Printed({ picture, width, height }: { picture: Picture; width: number; height: number }) {
  const print = usePrint(picture);
  return (
    <Group transform={[{ translateY: picture.top }]}>
      <Ink print={print} width={width} height={height - picture.top} melt={picture.melt ?? 64} />
    </Group>
  );
}

/** A ticket standing upright, cut to its shape: what is printed on it really ends at the bites and the holes. */
export function TicketSheet({ width, height, stub, paper, picture, children, foot, style }: Props) {
  const split = height - stub;
  const shape = { width, height, split, upright: true, corner: 20, bite: 11, hole: 5.2 };
  return (
    <View style={[{ width, height }, style]}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group clip={ticketPath({ ...shape, part: "main" })}>
          <Fill color={papers[paper]} />
          {picture && <Printed picture={picture} width={width} height={split + 1} />}
        </Group>
        <Path path={ticketPath({ ...shape, part: "stub" })} color={papers[stubOf(paper)]} />
      </Canvas>
      <OnPaper paper={paper}>
        <View style={{ height: split }}>{children}</View>
      </OnPaper>
      <OnPaper paper={stubOf(paper)}>
        <View style={{ height: stub }}>{foot}</View>
      </OnPaper>
    </View>
  );
}

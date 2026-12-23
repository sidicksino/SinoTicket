import { Icon } from "@/components/ui/Icon";
import { PosterText } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Txt } from "@/components/ui/Txt";
import { useTheme } from "@/context/ThemeContext";
import { seatsLeft, type TicketKind } from "@/lib/events";
import { money, shortMoney } from "@/lib/format";
import { INK, papers, stubOf, type Paper } from "@/theme/tokens";
import { ticketPath } from "@/theme/ticketPath";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const HEIGHT = 82;
const STUB = 122;
/** From here on we say how few are left. */
const FEW = 10;

type Props = { kind: TicketKind; paper: Paper; width: number; chosen: boolean; onChoose: () => void };

/** One price category: a blank ticket. The one you choose gets printed in the colours of the event. */
export function TicketChoice({ kind, paper, width, chosen, onChoose }: Props) {
  const { c } = useTheme();
  const { t } = useTranslation();
  const left = seatsLeft(kind);
  const gone = left === 0;
  const front = chosen ? INK : c.text;
  const printed = useSharedValue(chosen ? 1 : 0);
  useEffect(() => {
    printed.set(withTiming(chosen ? 1 : 0, { duration: 150 }));
  }, [chosen, printed]);
  const ink = useAnimatedStyle(() => ({ opacity: printed.value }));

  const shape = { width, height: HEIGHT, split: width - STUB, corner: 16, bite: 9, hole: 4.8 };
  const main = ticketPath({ ...shape, part: "main" });
  const stub = ticketPath({ ...shape, part: "stub" });
  const state = gone ? t("event.soldOut") : t(left <= FEW ? "event.few" : "event.left", { count: left });

  return (
    <Press
      feel="tick"
      give={0.985}
      disabled={gone}
      onPress={onChoose}
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen, disabled: gone }}
      accessibilityLabel={`${kind.name}, ${money(kind.price)}, ${state}`}
      style={{ width, height: HEIGHT, opacity: gone ? 0.5 : 1 }}
    >
      <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Path d={main} fill={c.panel} />
        <Path d={stub} fill={c.panel} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, ink]}>
        <Svg width={width} height={HEIGHT}>
          <Path d={main} fill={papers[paper]} />
          <Path d={stub} fill={papers[stubOf(paper)]} />
        </Svg>
      </Animated.View>

      <View style={styles.main}>
        <View style={[styles.mark, chosen ? { backgroundColor: INK, borderColor: INK } : { borderColor: c.faint }]}>
          {chosen && <Icon name="check" size={14} weight={3.2} color={papers[paper]} />}
        </View>
        <View style={{ flex: 1 }}>
          <Txt size="lead" weight="bold" color={front} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {kind.name}
          </Txt>
          <Txt size="small" weight={left <= FEW ? "bold" : "medium"} color={chosen ? INK : c.soft} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {state}
          </Txt>
        </View>
      </View>
      <View style={styles.stub}>
        <PosterText cap={17} cut={75} color={front} label="">
          {shortMoney(kind.price)}
        </PosterText>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  main: { position: "absolute", left: 24, right: STUB + 12, top: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: 13 },
  mark: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  stub: { position: "absolute", right: 0, width: STUB, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", paddingRight: 4 },
});

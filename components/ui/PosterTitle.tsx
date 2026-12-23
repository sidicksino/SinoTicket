import { useTheme } from "@/context/ThemeContext";
import { accentRoom, capOffset, layoutPoster, posterLine, type PosterCut, type PosterOptions } from "@/theme/poster";
import { useState } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

type Props = PosterOptions & {
  children: string;
  color?: string;
  /** Pass it when you know it: the title is then right on the very first frame. */
  width?: number;
  /** 1 for the title of the page. */
  header?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A title set like a wood-type poster: every line fills the width. See theme/poster.ts. */
export function PosterTitle({ children, color, width, header = true, style, ...options }: Props) {
  const { c } = useTheme();
  const [measured, setMeasured] = useState(0);
  const layout = layoutPoster(children, width ?? measured, options);

  return (
    <View
      accessible
      accessibilityRole={header ? "header" : "text"}
      accessibilityLabel={children}
      onLayout={width ? undefined : (e) => setMeasured(e.nativeEvent.layout.width)}
      style={[{ height: layout.height, width }, style]}
    >
      {layout.lines.map((line, i) => {
        const room = accentRoom(line.fontSize);
        return (
          <Text
            key={i}
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              styles.line,
              {
                top: line.top - capOffset(line.fontSize) - room,
                left: line.left * line.scaleX,
                width: line.width,
                paddingTop: room,
                fontFamily: line.fontFamily,
                fontSize: line.fontSize,
                color: color ?? c.text,
                transform: [{ scaleX: line.scaleX }],
              },
            ]}
          >
            {line.text}
          </Text>
        );
      })}
    </View>
  );
}

/** One word or number in poster letters of a given height, not stretched. */
export function PosterText({ children, cap, cut = 85, color, label, style }: { children: string; cap: number; cut?: PosterCut; color?: string; label?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const text = children.toLocaleUpperCase("fr").replace(/'/g, "’");
  const line = posterLine(text, cap, cut);
  const room = accentRoom(line.fontSize);
  return (
    <View accessible accessibilityLabel={label ?? children} style={[{ height: cap, width: line.width }, style]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[
          styles.line,
          {
            top: -capOffset(line.fontSize) - room,
            left: line.left,
            paddingTop: room,
            width: line.width * 1.08 + 8,
            fontFamily: line.fontFamily,
            fontSize: line.fontSize,
            color: color ?? c.text,
          },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: "absolute", left: 0, includeFontPadding: false, transformOrigin: "left center" },
});

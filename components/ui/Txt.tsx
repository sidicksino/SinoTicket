import { useTheme } from "@/context/ThemeContext";
import { font, type as sizes } from "@/theme/tokens";
import { Text, type TextProps } from "react-native";

type Props = TextProps & {
  size?: keyof typeof sizes;
  weight?: keyof typeof font;
  tone?: "text" | "soft" | "accent" | "ok" | "warn" | "bad" | "alarm";
  /** Overrides the tone. On paper, pass the ink. */
  color?: string;
  align?: "left" | "center" | "right";
};

export function Txt({ size = "body", weight = "regular", tone = "text", color, align, style, ...rest }: Props) {
  const { c } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[sizes[size], { fontFamily: font[weight], color: color ?? c[tone], textAlign: align }, style]}
    />
  );
}

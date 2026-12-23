import { useTheme } from "@/context/ThemeContext";
import Svg, { Path } from "react-native-svg";
import { icons, type IconName } from "./icons";

export type { IconName };

export function Icon({ name, size = 22, color, weight = 2.3 }: { name: IconName; size?: number; color?: string; weight?: number }) {
  const { c } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={icons[name]} stroke={color ?? c.text} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

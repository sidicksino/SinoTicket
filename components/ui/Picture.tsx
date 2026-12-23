import { pictures, ratio, type PictureName } from "@/assets/3d";
import { Image } from "expo-image";
import type { ImageStyle, StyleProp } from "react-native";

type Props = {
  name: PictureName;
  width: number;
  label?: string;
  style?: StyleProp<ImageStyle>;
  /** Called when the picture is on the screen: the moment to let it move. */
  onReady?: () => void;
};

/** One of the 3D pictures, at its own proportions. */
export function Picture({ name, width, label, style, onReady }: Props) {
  return (
    <Image
      source={pictures[name]}
      contentFit="fill"
      accessible={!!label}
      accessibilityLabel={label}
      onDisplay={onReady}
      style={[{ width, height: width / ratio[name] }, style]}
    />
  );
}

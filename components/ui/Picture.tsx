import { pictures, ratio, type PictureName } from "@/assets/3d";
import { Image } from "expo-image";
import type { ImageStyle, StyleProp } from "react-native";

type Props = {
  name: PictureName;
  width: number;
  label?: string;
  style?: StyleProp<ImageStyle>;
};

/** One of the 3D pictures, at its own proportions. */
export function Picture({ name, width, label, style }: Props) {
  return (
    <Image
      source={pictures[name]}
      contentFit="fill"
      accessible={!!label}
      accessibilityLabel={label}
      style={[{ width, height: width / ratio[name] }, style]}
    />
  );
}

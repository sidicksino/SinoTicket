import { ratio, stageScreen } from "@/assets/3d";
import { Picture } from "@/components/ui/Picture";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { INK, type Paper } from "@/theme/tokens";
import { View } from "react-native";

const PAD = 13;
export const stageHeight = (width: number) => width / ratio["stage-azur"];

/** The stage in 3D, with the title of the event on its screen. */
export function Stage({ title, paper, width }: { title: string; paper: Paper; width: number }) {
  const height = stageHeight(width);
  const screen = {
    left: stageScreen.left * width,
    top: stageScreen.top * height,
    width: (stageScreen.right - stageScreen.left) * width,
    height: (stageScreen.bottom - stageScreen.top) * height,
  };
  return (
    <View style={{ width, height }}>
      <Picture name={`stage-${paper}`} width={width} />
      <View style={[{ position: "absolute", alignItems: "center", justifyContent: "center" }, screen]}>
        <PosterTitle width={screen.width - PAD * 2} maxHeight={screen.height - PAD * 2} maxLines={3} color={INK} header={false}>
          {title}
        </PosterTitle>
      </View>
    </View>
  );
}

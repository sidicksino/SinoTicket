import { ratio, turns, type TurnName } from "@/assets/3d";
import { Canvas, FilterMode, Image, MipmapMode, Skia, type SkImage } from "@shopify/react-native-skia";
import * as Device from "expo-device";
import { useEffect, useState } from "react";
import { Image as RNImage, type StyleProp, View, type ViewStyle } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";

/** Phones with little memory turn in bigger steps. */
const STEP = Device.totalMemory && Device.totalMemory < 3.2e9 ? 2 : 1;

const loading = new Map<TurnName, Promise<SkImage[]>>();
const ready = new Map<TurnName, SkImage[]>();

/** Fetches all pictures of a turning object. Call it early to have them ready when the page opens. */
export function loadTurn(name: TurnName) {
  let job = loading.get(name);
  if (!job) {
    const files = turns[name].filter((_, i) => i % STEP === 0);
    job = Promise.all(
      files.map(async (file) => {
        const data = await Skia.Data.fromURI(RNImage.resolveAssetSource(file)!.uri);
        return Skia.Image.MakeImageFromEncoded(data)!;
      }),
    ).then((images) => {
      ready.set(name, images);
      return images;
    });
    job.catch(() => loading.delete(name));
    loading.set(name, job);
  }
  return job;
}

type Props = {
  name: TurnName;
  width: number;
  /** 0 is the first picture of the turn, 1 the last. */
  progress: SharedValue<number>;
  /** What it is, for someone who cannot see it. Leave out when it only decorates. */
  label?: string;
  style?: StyleProp<ViewStyle>;
};

/** A real 3D object, photographed all the way round. The picture that is shown follows `progress`. */
export function Spin3D({ name, width, progress, label, style }: Props) {
  const height = width / ratio[name];
  const [images, setImages] = useState<SkImage[]>(() => ready.get(name) ?? []);

  useEffect(() => {
    let alive = true;
    loadTurn(name)
      .then((all) => alive && setImages(all))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [name]);

  const image = useDerivedValue(() => {
    const last = images.length - 1;
    if (last < 0) return null;
    return images[Math.round(Math.max(0, Math.min(1, progress.value)) * last)];
  }, [images]);

  return (
    <View
      pointerEvents="none"
      accessible={!!label}
      accessibilityRole={label ? "image" : undefined}
      accessibilityLabel={label}
      style={[{ width, height }, style]}
    >
      <Canvas style={{ width, height }}>
        <Image image={image} x={0} y={0} width={width} height={height} fit="fill" sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.Linear }} />
      </Canvas>
    </View>
  );
}

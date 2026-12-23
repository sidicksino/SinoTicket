import { prints, type StandIn } from "@/assets/prints";
import { isLost, plate, plateNow, type Plate } from "@/lib/prints";
import { INK } from "@/theme/tokens";
import { Canvas, FilterMode, Group, ImageShader, MipmapMode, Rect, Shader, Skia, rect } from "@shopify/react-native-skia";
import { useEffect, useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useSharedValue, withTiming } from "react-native-reanimated";

/**
 * A photograph printed in one black ink. White stays bare, so whatever lies underneath is the paper.
 * With `screen` the greys break up into the dots of a printing press. Along `melt`, its upper edge,
 * the dots get smaller and smaller until only paper is left: a printer's way to end a picture softly.
 */
const press = Skia.RuntimeEffect.Make(`
uniform shader photo;
uniform float2 levels;
uniform float gamma;
uniform float3 ink;
uniform float screen;
uniform float melt;

float dots(float2 p, float size) {
  float2 q = float2(p.x + p.y, p.x - p.y) * 2.2214 / size;
  return 0.5 + 0.25 * (cos(q.x) + cos(q.y));
}

// Bare paper stays bare: a dot needs some tone to exist.
float dotted(float2 p, float size, float edge, float cover) {
  float d = dots(p, size);
  return smoothstep(d - edge, d + edge, cover) * smoothstep(0.03, 0.16, cover);
}

half4 main(float2 p) {
  float l = dot(photo.eval(p).rgb, half3(0.2126, 0.7152, 0.0722));
  l = pow(clamp((l - levels.x) / (levels.y - levels.x), 0.0, 1.0), gamma);
  float cover = 1.0 - l;
  if (screen > 0.0) {
    cover = mix(cover, dotted(p, screen, 0.2, cover), 0.62);
  }
  if (melt > 0.0 && p.y < melt) {
    float t = clamp(p.y / melt, 0.0, 1.0);
    float left = cover * t * t * (3.0 - 2.0 * t);
    cover = mix(dotted(p, 4.0, 0.08, left), cover, smoothstep(0.55, 1.0, t));
  }
  return half4(half3(ink) * cover, cover);
}`)!;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

type Photo = {
  /** Address of the photograph. When it is missing or does not load, a print of the same kind takes its place. */
  uri?: string | null;
  category?: string | null;
  /** Picks among several stand-in prints, always the same one for the same event. */
  seed?: string;
};

type Finish = {
  width: number;
  height: number;
  /**
   * Which part stays visible when the photograph is cropped: 0 is left or top, 1 is right or bottom.
   * Photographs keep a little more of their upper half, where the faces are; each stand-in knows its best part.
   */
  focus?: { x?: number; y?: number };
  color?: string;
  /** Size of the printing dots. 0 for smooth. */
  screen?: number;
  /** Height of the upper edge that dissolves into dots. 0 for a straight cut. */
  melt?: number;
};

function standIn(category?: string | null, seed = ""): StandIn {
  const list: StandIn[] = prints[(category ?? "") as keyof typeof prints] ?? prints.Any;
  let sum = 0;
  for (const ch of seed) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0;
  return list[sum % list.length];
}

/** Longer than this on a slow line, and the poster hangs with its stand-in. */
const PATIENCE = 5000;

type Hung = { key: string; plate?: Plate; own: boolean };

/** The photograph itself, or its stand-in once it is clear that it does not come. */
function usePlate(uri: string | null | undefined, spare: number): Hung {
  const key = `${uri}`;
  const known = (): Hung => {
    const own = !!uri && !isLost(uri);
    return { key, plate: plateNow(own ? uri : spare), own };
  };
  const [state, setState] = useState(known);
  const current = state.key === key ? state : known();

  useEffect(() => {
    let alive = true;
    const show = (plate: Plate, own: boolean) => alive && setState({ key, plate, own });
    const fallBack = () => void plate(spare).then((p) => show(p, false)).catch(() => {});
    if (!uri) {
      fallBack();
      return () => {
        alive = false;
      };
    }
    const late = setTimeout(fallBack, PATIENCE);
    plate(uri)
      .then((p) => show(p, true))
      .catch(fallBack)
      .finally(() => clearTimeout(late));
    return () => {
      alive = false;
      clearTimeout(late);
    };
  }, [key, uri, spare]);

  return current;
}

/** Fetches the photograph of an event, for `Ink` to print. */
export function usePrint({ uri, category, seed }: Photo) {
  const spare = standIn(category, seed);
  return { ...usePlate(uri, spare.file), spare };
}

/** The portrait of a person. Nothing stands in for a face: until there is one, this is null. */
export function usePortrait(uri?: string | null) {
  const [came, setCame] = useState(() => ({ uri, plate: uri ? plateNow(uri) : undefined }));
  useEffect(() => {
    if (!uri) return;
    let alive = true;
    plate(uri)
      .then((p) => alive && setCame({ uri, plate: p }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uri]);
  return uri && came.uri === uri && came.plate ? { plate: came.plate, own: true } : null;
}

/** The print itself, for use inside a canvas. Its upper left corner is the origin. */
export function Ink({ print, width, height, focus, color = INK, screen = 0, melt = 0 }: Finish & { print: { plate?: Plate; own: boolean; spare?: StandIn } }) {
  const { plate: shown, own, spare } = print;

  // What was already on another page is simply there; only what arrives late fades in.
  const there = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    if (shown) there.set(withTiming(1, { duration: 260 }));
  }, [shown, there]);
  if (!shown) return null;

  const scale = Math.max(width / shown.image.width(), height / shown.image.height());
  const w = shown.image.width() * scale;
  const h = shown.image.height() * scale;
  const y = focus?.y !== undefined ? (height - h) * focus.y : own ? (height - h) * 0.38 : Math.max(height - h, -(spare?.top ?? 0) * h);
  const frame = rect((width - w) * (focus?.x ?? 0.5), y, w, h);

  return (
    <Group opacity={there}>
      <Rect x={0} y={0} width={width} height={height}>
        <Shader source={press} uniforms={{ levels: shown.levels, gamma: shown.gamma, ink: rgb(color), screen, melt: own || spare?.cut ? melt : 0 }}>
          <ImageShader image={shown.image} fit="fill" rect={frame} tx="clamp" ty="clamp" sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.Linear }} />
        </Shader>
      </Rect>
    </Group>
  );
}

/** A photograph printed straight on whatever lies underneath. */
export function Print({ uri, category, seed, style, ...finish }: Photo & Finish & { style?: StyleProp<ViewStyle> }) {
  const print = usePrint({ uri, category, seed });
  const { width, height } = finish;
  return (
    <View pointerEvents="none" style={[{ width, height, overflow: "hidden" }, style]}>
      {/* A little taller than its frame, so that no line of bare paper shows under it after rounding. */}
      <Canvas style={{ width, height: height + 2 }}>
        <Ink print={print} {...finish} height={height + 2} />
      </Canvas>
    </View>
  );
}

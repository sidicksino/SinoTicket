import { AlphaType, ColorType, FilterMode, MipmapMode, Skia, rect, type SkImage } from "@shopify/react-native-skia";
import { Image as CachedImage } from "expo-image";
import { Image as RNImage } from "react-native";

/** A photograph, ready to be printed: measured, so that every print has real blacks and real paper. */
export type Plate = { image: SkImage; levels: [number, number]; gamma: number };
type Source = string | number;

/** Wider than any phone needs. Larger photographs only cost memory. */
const WIDEST = 1440;
const KEPT = 24;

const ready = new Map<Source, Plate>();
const coming = new Map<Source, Promise<Plate>>();
/** Photographs that did not come last time. They are asked for again, but nobody waits for them. */
const lost = new Set<Source>();

/** Pictures from the network are kept on the phone: they cost data once, and are there without a connection. */
async function locate(source: Source) {
  if (typeof source === "number") return RNImage.resolveAssetSource(source)!.uri;
  if (!source.startsWith("http")) return source;
  const path = (await CachedImage.prefetch(source, "disk")) ? await CachedImage.getCachePathAsync(source) : null;
  if (!path) throw new Error("The picture could not be fetched");
  return path.startsWith("file:") ? path : `file://${path}`;
}

function redraw(image: SkImage, width: number, height: number) {
  const surface = Skia.Surface.Make(width, height);
  if (!surface) return null;
  surface.getCanvas().drawImageRectOptions(image, rect(0, 0, image.width(), image.height()), rect(0, 0, width, height), FilterMode.Linear, MipmapMode.Linear);
  return surface.makeImageSnapshot();
}

function expose(image: SkImage): Pick<Plate, "levels" | "gamma"> {
  const side = 24;
  const pixels = redraw(image, side, side)?.readPixels(0, 0, { width: side, height: side, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!pixels) return { levels: [0.06, 0.92], gamma: 1 };
  const tones: number[] = [];
  for (let i = 0; i < pixels.length; i += 4) tones.push((pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722) / 255);
  tones.sort((a, b) => a - b);
  const at = (q: number) => tones[Math.floor(q * (tones.length - 1))];
  const dark = Math.min(at(0.03), 0.3) * 0.9;
  const bright = Math.max(at(0.95) * 0.97, dark + 0.3);
  const middle = Math.min(0.98, Math.max(0.03, (at(0.5) - dark) / (bright - dark)));
  // A night photograph would come out as a black square: open it up until the paper shows.
  const gamma = Math.max(0.5, Math.min(1.12, Math.log(0.52) / Math.log(middle)));
  return { levels: [dark, bright], gamma };
}

async function make(source: Source): Promise<Plate> {
  let image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(await locate(source)));
  if (!image) throw new Error("Not a picture");
  if (image.width() > WIDEST) image = redraw(image, WIDEST, Math.round((image.height() * WIDEST) / image.width())) ?? image;
  return { image, ...expose(image) };
}

/** The plate, if it is already there. */
export const plateNow = (source: Source) => ready.get(source);
export const isLost = (source: Source) => lost.has(source);

/** Fetches and measures a photograph once, however many posters show it. */
export function plate(source: Source): Promise<Plate> {
  let job = coming.get(source);
  if (!job) {
    job = make(source).then((made) => {
      lost.delete(source);
      ready.set(source, made);
      if (ready.size > KEPT) {
        const oldest = ready.keys().next().value!;
        ready.delete(oldest);
        coming.delete(oldest);
      }
      return made;
    });
    // A failure is not remembered: the next poster may have a connection again.
    job.catch(() => {
      lost.add(source);
      coming.delete(source);
    });
    coming.set(source, job);
  }
  return job;
}

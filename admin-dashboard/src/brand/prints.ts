/**
 * Prints a photograph in one black ink, the way the mobile app does (components/ui/Print.tsx): white stays
 * bare, so whatever lies underneath is the paper. The photograph is measured first, so that every print has
 * real blacks and real paper, and along its upper edge the dots get smaller until only paper is left.
 */
import crowd from "../assets/prints/crowd.webp";
import dancer from "../assets/prints/dancer.webp";
import drape from "../assets/prints/drape.webp";
import drum from "../assets/prints/drum.webp";
import guitar from "../assets/prints/guitar.webp";
import kick from "../assets/prints/kick.webp";
import microphones from "../assets/prints/microphones.webp";
import synth from "../assets/prints/synth.webp";

/** `top` is where the best part begins. `cut`: something is already in the picture there, so its edge must dissolve. */
export type StandIn = { file: string; top: number; cut?: boolean };

const standIns: Record<string, StandIn[]> = {
  Music: [
    { file: guitar, top: 0.13, cut: true },
    { file: synth, top: 0.37 },
  ],
  Sports: [{ file: kick, top: 0.33, cut: true }],
  Cultural: [
    { file: dancer, top: 0.14 },
    { file: drum, top: 0.2, cut: true },
  ],
  Business: [{ file: microphones, top: 0.2 }],
  Fashion: [{ file: drape, top: 0.01 }],
  Any: [{ file: crowd, top: 0.48 }],
};

/** The photograph for an event that has none: always the same one, and the same one as in the mobile app. */
export function standIn(category?: string | null, seed = ""): StandIn {
  const list = standIns[category ?? ""] ?? standIns.Any;
  let sum = 0;
  for (const ch of seed) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0;
  return list[sum % list.length];
}

export type Plate = { image: HTMLImageElement; levels: [number, number]; gamma: number };

const KEPT = 40;
const plates = new Map<string, Promise<Plate>>();

function measure(image: HTMLImageElement): Pick<Plate, "levels" | "gamma"> {
  const side = 24;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, side, side);
  const { data } = ctx.getImageData(0, 0, side, side);
  const tones: number[] = [];
  for (let i = 0; i < data.length; i += 4) tones.push((data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255);
  tones.sort((a, b) => a - b);
  const at = (q: number) => tones[Math.floor(q * (tones.length - 1))];
  const dark = Math.min(at(0.03), 0.3) * 0.9;
  const bright = Math.max(at(0.95) * 0.97, dark + 0.3);
  const middle = Math.min(0.98, Math.max(0.03, (at(0.5) - dark) / (bright - dark)));
  // A night photograph would come out as a black square: open it up until the paper shows.
  return { levels: [dark, bright], gamma: Math.max(0.5, Math.min(1.12, Math.log(0.52) / Math.log(middle))) };
}

/** Fetches and measures a photograph once, however many posters show it. */
export function plate(src: string): Promise<Plate> {
  let job = plates.get(src);
  if (!job) {
    job = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      // Reading the pixels of a picture from another address needs its permission.
      if (/^https?:/.test(src)) image.crossOrigin = "anonymous";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("The picture could not be loaded"));
      image.src = src;
    }).then((image) => ({ image, ...measure(image) }));
    job.catch(() => plates.delete(src));
    plates.set(src, job);
    if (plates.size > KEPT) plates.delete(plates.keys().next().value!);
  }
  return job;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Finish = { width: number; height: number; melt?: number; ink?: [number, number, number]; focus?: number };

/** Draws the print into a canvas of `width` × `height` CSS pixels. */
export function ink(canvas: HTMLCanvasElement, { image, levels, gamma }: Plate, spare: StandIn | null, { width, height, melt = 0, ink: [r, g, b] = [22, 20, 26], focus }: Finish) {
  const density = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(width * density));
  const h = Math.max(1, Math.round(height * density));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const iw = image.naturalWidth * scale;
  const ih = image.naturalHeight * scale;
  // Photographs keep a little more of their upper half, where the faces are; a stand-in knows its best part.
  const y = focus !== undefined ? (h - ih) * focus : spare ? Math.max(h - ih, -spare.top * ih) : (h - ih) * 0.38;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, (w - iw) / 2, y, iw, ih);
  const picture = ctx.getImageData(0, 0, w, h);
  const { data } = picture;

  const cover = new Float32Array(256);
  for (let i = 0; i < 256; i++) cover[i] = 1 - Math.pow(clamp((i / 255 - levels[0]) / (levels[1] - levels[0])), gamma);

  const edge = spare && !spare.cut ? 0 : melt * density;
  const step = 2.2214 / 4 / density;
  for (let row = 0, i = 0; row < h; row++) {
    const t = edge > 0 ? row / edge : 1;
    const kept = t < 1 ? t * t * (3 - 2 * t) : 1;
    const solid = t < 1 ? smooth(0.55, 1, t) : 1;
    for (let col = 0; col < w; col++, i += 4) {
      let c = cover[Math.round(data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722)];
      if (t < 1) {
        const left = c * kept;
        const dot = 0.5 + 0.25 * (Math.cos((col + row) * step) + Math.cos((col - row) * step));
        const dotted = smooth(dot - 0.08, dot + 0.08, left) * smooth(0.03, 0.16, left);
        c = dotted * (1 - solid) + c * solid;
      }
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.round(c * 255);
    }
  }
  ctx.putImageData(picture, 0, 0);
}

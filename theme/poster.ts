/**
 * Sets a title the way a wood-type poster printer does: every line fills the full width, all lines have
 * the same height, and what changes from line to line is how wide the letters are cut.
 *
 * Eleven widths of the typeface are bundled (Poster-50 to Poster-150). For every way of breaking the title
 * into lines we know, from the measured letters, how tall each line can be; the best filled block wins.
 */
import metrics from "./poster-metrics.json";

const UPM = 2000;
const CAP = 1350;
const ASCENT = 1590;

type Cut = {
  a: Record<string, number>;
  k: Record<string, number>;
  l: Record<string, number>;
  r: Record<string, number>;
  up: Record<string, number>;
  down: Record<string, number>;
};
const CUTS = metrics as unknown as Record<string, Cut>;
/** The widths that exist, from condensed to extra wide. */
export type PosterCut = keyof typeof metrics extends infer K ? (K extends `${infer N extends number}` ? N : never) : never;
const WIDTHS = Object.keys(CUTS).map(Number).sort((x, y) => x - y);
const NARROW = WIDTHS[0];
const WIDE = WIDTHS[WIDTHS.length - 1];

/** Space between two lines, as a part of the letter height. */
const GAP = 0.13;
/** A very short line may be this much taller than the others. */
const GROW = 1.45;

export type PosterLine = {
  text: string;
  fontFamily: string;
  fontSize: number;
  /** Small horizontal correction, because there are eleven widths and not a thousand. */
  scaleX: number;
  /** Height of the capitals. */
  cap: number;
  /** Top of the capitals, measured from the top of the block. */
  top: number;
  /** Width the text box needs before the correction. */
  width: number;
  /** Shifts the text so that its first letter, not the white in front of it, touches the margin. */
  left: number;
};

export type PosterLayout = { width: number; height: number; lines: PosterLine[] };

export type PosterOptions = {
  maxHeight?: number;
  maxLines?: number;
  /** Tallest letters allowed. */
  maxCap?: number;
};

/** Width of a line whose capitals are 1 tall, from the ink of the first letter to the ink of the last. */
function natural(line: string, width: number) {
  const cut = CUTS[width];
  let total = -(cut.l[line[0]] ?? 0) - (cut.r[line[line.length - 1]] ?? 0);
  for (let i = 0; i < line.length; i++) {
    total += cut.a[line[i]] ?? cut.a.O;
    if (i) total += cut.k[line[i - 1] + line[i]] ?? 0;
  }
  return total / CAP;
}

const most = (line: string, table: Record<string, number>) => {
  let value = 0;
  for (const c of line) value = Math.max(value, table[c] ?? 0);
  return value / CAP;
};

/** Non-breaking spaces (before ! and ? in French) hold their words together. */
const wordsOf = (title: string) =>
  title.toLocaleUpperCase("fr").replace(/'/g, "’").split(/[ \t\n]+/).filter(Boolean);

/** A line break already separates, so a colon or dash there is only noise. */
const trimmed = (words: string[]) =>
  words.join(" ").replace(/\u00a0/g, " ").replace(/^[-–:|]\s*/, "").replace(/\s*[-–:|,]$/, "");

function* breaks(words: string[], lines: number): Generator<string[]> {
  if (lines === 1) {
    yield [trimmed(words)];
    return;
  }
  for (let i = 1; i <= words.length - lines + 1; i++) {
    for (const rest of breaks(words.slice(i), lines - 1)) yield [trimmed(words.slice(0, i)), ...rest];
  }
}

/** Words that belong to the next one: a line should not end with them. */
const LEANING = /(^|\s)(À|A|AU|AUX|DE|DU|DES|D’|LE|LA|LES|EN|ET|UN|UNE|SUR|VS|OF|THE|AND|AN|IN|ON|AT|TO|YOUR|MY|&)$/;

type Measured = { text: string; narrow: number; wide: number; rise: number; drop: number };

/** Heights and positions of all lines when the common letter height is h. */
function stack(lines: Measured[], width: number, h: number) {
  const caps = lines.map((l) => (l.wide * h >= width ? h : Math.min(width / l.wide, h * GROW)));
  let y = 0;
  const tops = caps.map((cap, i) => {
    const rise = lines[i].rise * cap;
    if (i === 0) y = rise;
    else y += Math.max(GAP * h, rise + lines[i - 1].drop * caps[i - 1] + 0.05 * h);
    const top = y;
    y += cap;
    return top;
  });
  const last = lines.length - 1;
  return { caps, tops, height: y + lines[last].drop * caps[last] };
}

const measured = new Map<string, Measured>();
function measure(text: string): Measured {
  let m = measured.get(text);
  if (!m) {
    const cut = CUTS[95];
    m = { text, narrow: natural(text, NARROW), wide: natural(text, WIDE), rise: most(text, cut.up), drop: most(text, cut.down) };
    measured.set(text, m);
  }
  return m;
}

const cache = new Map<string, PosterLayout>();

export function layoutPoster(title: string, width: number, options: PosterOptions = {}): PosterLayout {
  const { maxHeight = width * 0.86, maxLines = 4, maxCap = width * 0.6 } = options;
  const key = [title, Math.round(width), Math.round(maxHeight), maxLines, Math.round(maxCap)].join("|");
  const known = cache.get(key);
  if (known) return known;

  const words = wordsOf(title);
  if (!words.length || width <= 0) return { width, height: 0, lines: [] };

  let best: { score: number; lines: Measured[]; h: number } | null = null;
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    for (const option of breaks(words, n)) {
      if (option.some((l) => !l)) continue;
      const lines = option.map(measure);
      // As tall as the longest line allows in the narrowest cut, then down until the block fits.
      let h = Math.min(maxCap, ...lines.map((l) => width / l.narrow));
      for (let i = 0; i < 90 && stack(lines, width, h).height > maxHeight; i++) h *= 0.975;
      const s = stack(lines, width, h);

      let score = s.height / maxHeight + (0.9 * h) / width;
      const cuts = lines.map((l, i) => {
        const t = (width / s.caps[i] - l.narrow) / (l.wide - l.narrow);
        return Math.max(0, Math.min(1.25, t));
      });
      cuts.forEach((t, i) => {
        if (t < 0.12) score -= 0.12;                                   // squeezed to the limit
        if (t > 1.02) score -= 0.5 * (t - 1);                          // cannot fill the width
        score -= 0.22 * (s.caps[i] / h - 1);                           // taller than its neighbours
        const letters = lines[i].text.replace(/[^\p{L}\p{N}]/gu, "").length;
        if (letters <= 3 && words.length > 1) score -= 0.22;           // "DE" or "VS" on its own
        if (i < lines.length - 1 && LEANING.test(lines[i].text)) score -= 0.2;
      });
      const mean = cuts.reduce((a, b) => a + b, 0) / cuts.length;
      score -= 0.25 * Math.max(...cuts.map((t) => Math.abs(t - mean)));
      if (!best || score > best.score) best = { score, lines, h };
    }
  }

  const { lines, h } = best!;
  const s = stack(lines, width, h);
  const layout: PosterLayout = {
    width,
    height: s.height,
    lines: lines.map((l, i) => {
      const cap = s.caps[i];
      let cut = WIDE;
      let error = Infinity;
      for (const w of WIDTHS) {
        const e = Math.abs(Math.log((natural(l.text, w) * cap) / width));
        if (e < error) [cut, error] = [w, e];
      }
      const own = natural(l.text, cut) * cap;
      return {
        text: l.text,
        fontFamily: `Poster-${cut}`,
        fontSize: (cap * UPM) / CAP,
        scaleX: Math.max(0.86, Math.min(1.12, width / own)),
        cap,
        top: s.tops[i],
        width: own * 1.06 + 4,
        left: -((CUTS[cut].l[l.text[0]] ?? 0) / CAP) * cap,
      };
    }),
  };
  if (cache.size > 400) cache.clear();
  cache.set(key, layout);
  return layout;
}

const inCapitals = (text: string) => text.toLocaleUpperCase("fr").replace(/\u00a0/g, " ").replace(/'/g, "’");

/** One line at a chosen letter height, not stretched: for numbers and short labels. `width` is that of the ink alone. */
export function posterLine(text: string, cap: number, cut: PosterCut) {
  const plain = inCapitals(text);
  return { fontFamily: `Poster-${cut}`, fontSize: (cap * UPM) / CAP, width: natural(plain, cut) * cap, left: -((CUTS[cut].l[plain[0]] ?? 0) / CAP) * cap };
}

/** The widest letters of this height that fit. Only when the narrowest are still too wide do they get smaller. */
export function fitLine(text: string, cap: number, width: number): { cap: number; cut: PosterCut } {
  const plain = inCapitals(text);
  const cut = [...WIDTHS].reverse().find((w) => natural(plain, w) * cap <= width) ?? NARROW;
  return { cut: cut as PosterCut, cap: Math.min(cap, width / natural(plain, cut)) };
}

/** Distance from the top of a text box to the top of its capitals. */
export const capOffset = (fontSize: number) => ((ASCENT - CAP) / UPM) * fontSize;

/** Extra room above the text box so that accents are not cut off. */
export const accentRoom = (fontSize: number) => 0.12 * fontSize;

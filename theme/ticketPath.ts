/**
 * The shape of the logo, as an outline: a card with a bite out of each short side and a row of punched
 * holes where the stub comes off. Everything in the app that is a ticket uses it, and nothing else does.
 *
 * Drawn lying down with the stub on the right; `upright` turns it so that the stub is at the bottom.
 */
export type TicketShape = {
  width: number;
  height: number;
  /** Distance from the start (left, or top when upright) to the tear line. */
  split: number;
  upright?: boolean;
  corner?: number;
  bite?: number;
  hole?: number;
  part?: "whole" | "main" | "stub";
  /** The stub was torn off: rough paper between the holes. */
  torn?: boolean;
};

/** Always the same rough edge for the same place, so it does not crawl when the page is drawn again. */
const rough = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Centres of the holes along a tear line of this length. */
export function holesOf(length: number, hole: number) {
  const pitch = hole * 3.1;
  let n = Math.max(1, Math.floor((length - hole * 2.2) / pitch));
  if (n % 2 === 0) n -= 1;
  return Array.from({ length: n }, (_, i) => length / 2 + (i - (n - 1) / 2) * pitch);
}

export function ticketPath(shape: TicketShape): string {
  const { split, upright = false, corner = 18, bite = 10, hole = 5, part = "whole", torn = false } = shape;
  const w = upright ? shape.height : shape.width;
  const h = upright ? shape.width : shape.height;
  const r = Math.min(corner, h / 2 - bite);
  const n = (v: number) => +v.toFixed(2);
  const at = (x: number, y: number) => (upright ? `${n(y)} ${n(x)}` : `${n(x)} ${n(y)}`);
  const to = (x: number, y: number) => `L${at(x, y)}`;
  const arc = (radius: number, clockwise: boolean, x: number, y: number) =>
    `A${n(radius)} ${n(radius)} 0 0 ${clockwise !== upright ? 1 : 0} ${at(x, y)}`;
  const holes = holesOf(h, hole);

  const biteAt = (x: number, down: boolean) =>
    down ? to(x, h / 2 - bite) + arc(bite, false, x, h / 2 + bite) : to(x, h / 2 + bite) + arc(bite, false, x, h / 2 - bite);

  // The tear line, walked down (edge of the main part) or up (edge of the stub).
  const tear = (down: boolean) => {
    const order = down ? holes : [...holes].reverse();
    const s = down ? 1 : -1;
    let from = down ? 0 : h;
    let d = "";
    const fibres = (a: number, b: number) => {
      if (!torn) return "";
      const count = Math.max(1, Math.round(Math.abs(b - a) / 4));
      let out = "";
      for (let i = 1; i < count; i++) {
        const y = a + ((b - a) * i) / count;
        out += to(split + (rough(y * 1.7 + (down ? 0 : 50)) - 0.5) * 4.2, y);
      }
      return out;
    };
    for (const c of order) {
      d += fibres(from, c - s * hole) + to(split, c - s * hole) + arc(hole, false, split, c + s * hole);
      from = c + s * hole;
    }
    const end = down ? h : 0;
    return d + fibres(from, end) + to(split, end);
  };

  if (part === "main")
    return `M${at(r, 0)}${to(split, 0)}${tear(true)}${to(r, h)}${arc(r, true, 0, h - r)}${biteAt(0, false)}${to(0, r)}${arc(r, true, r, 0)}Z`;
  if (part === "stub")
    return `M${at(split, 0)}${to(w - r, 0)}${arc(r, true, w, r)}${biteAt(w, true)}${to(w, h - r)}${arc(r, true, w - r, h)}${to(split, h)}${tear(false)}Z`;

  const outline = `M${at(r, 0)}${to(w - r, 0)}${arc(r, true, w, r)}${biteAt(w, true)}${to(w, h - r)}${arc(r, true, w - r, h)}${to(r, h)}${arc(r, true, 0, h - r)}${biteAt(0, false)}${to(0, r)}${arc(r, true, r, 0)}Z`;
  const punched = holes.map((c) => `M${at(split, c - hole)}${arc(hole, true, split, c + hole)}${arc(hole, true, split, c - hole)}Z`).join("");
  return outline + punched;
}

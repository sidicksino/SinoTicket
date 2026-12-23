/**
 * A strip of tickets fresh from the press, still joined together: it comes in from the left, coils twice and
 * leaves on the right. The paper itself stays where it is; what is printed on it runs along (`run`).
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshPhysicalMaterial, RepeatWrapping, Vector3, type Plane } from "three";
import { layoutPoster } from "../brand/poster";
import { INK, KINDS, paperOf, papers, stubOf, type Kind } from "../brand/tokens";
import { drawPoster, drawText, drawTitle, sheet } from "./kit";

export type Bill = { kind: Kind; title: string; day: string; time: string };

/** One ticket of the strip. */
export const TICKET = 430;
const TALL = 180;
const STUB = 92;
export const PHOTO = { width: 164, height: TALL };
const DENSITY = 3;

const RADIUS = 236;
const RISE = 212;
const COILS = 2;
const THICK = 3;
/** The coil with its loose ends cut off, for whoever has to find room for it. */
export const COIL = { width: RADIUS * 2 + 40, height: RISE * COILS + TALL + 70 };

/** The middle of the strip, `t` from the first to the last coil in turns; before and after it runs off sideways. */
function middle(t: number, to: Vector3) {
  const low = -(RISE * COILS) / 2;
  const turn = Math.PI * 2;
  if (t >= 0 && t <= COILS) return to.set(Math.sin(t * turn) * RADIUS, low + t * RISE, Math.cos(t * turn) * RADIUS);
  const over = t < 0 ? t : t - COILS;
  const x = over * turn * RADIUS;
  // The slope of the coil dies out, and the end swings towards you.
  const far = Math.abs(x);
  const drift = (Math.sign(x) * (1 - Math.exp(-far / 260)) * 260 * RISE) / (turn * RADIUS);
  const near = x < 0 ? 120 * (1 - Math.cos(Math.min(1, far / 1100) * Math.PI)) * 0.5 : -60 * Math.min(1, far / 500) ** 2;
  return to.set(x, (t < 0 ? low : -low) + drift, RADIUS + near);
}

function ribbon(): BufferGeometry {
  const from = -1.9;
  const until = COILS + 1.1;
  const steps = 560;
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const at = new Vector3();
  const before = new Vector3();
  const after = new Vector3();
  const out = new Vector3();
  const up = new Vector3();
  let length = 0;
  const last = middle(from, new Vector3());
  const rows: { p: Vector3; up: Vector3; out: Vector3; s: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + ((until - from) * i) / steps;
    middle(t, at);
    length += at.distanceTo(last);
    last.copy(at);
    const along = middle(t + 0.002, after).sub(middle(t - 0.002, before)).normalize();
    up.set(0, 1, 0).addScaledVector(along, -along.y).normalize();
    out.crossVectors(along, up).normalize();
    rows.push({ p: at.clone(), up: up.clone(), out: out.clone(), s: length });
  }
  // The front of the first coil shows the start of a ticket.
  const zero = rows.find((row) => row.p.x > -TICKET / 2)!.s;

  // Four long faces: the print, the back, and the two cut edges, which take the colour lying next to them.
  const faces = [
    { a: [1, 1], b: [-1, 1], n: "out", sign: 1, v: [1, 0], group: 0 },
    { a: [-1, -1], b: [1, -1], n: "out", sign: -1, v: [0, 1], group: 1 },
    { a: [1, -1], b: [1, 1], n: "up", sign: 1, v: [0.985, 0.985], group: 0 },
    { a: [-1, 1], b: [-1, -1], n: "up", sign: -1, v: [0.015, 0.015], group: 0 },
  ] as const;
  const groups: [number, number, number][] = [];
  for (const face of faces) {
    const first = position.length / 3;
    const start = index.length;
    rows.forEach((row, i) => {
      [face.a, face.b].forEach(([high, front], side) => {
        const p = row.p.clone().addScaledVector(row.up, (high * TALL) / 2).addScaledVector(row.out, (front * THICK) / 2);
        const n = face.n === "out" ? row.out : row.up;
        position.push(p.x, p.y, p.z);
        normal.push(n.x * face.sign, n.y * face.sign, n.z * face.sign);
        uv.push((row.s - zero) / (TICKET * KINDS.length), face.v[side]);
      });
      if (i === 0) return;
      const k = first + i * 2;
      index.push(k - 2, k - 1, k, k, k - 1, k + 1);
    });
    groups.push([start, index.length - start, face.group]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  for (const group of groups) geometry.addGroup(...group);
  return geometry;
}

/** The photograph has no edge on the side of the title: it comes out of the paper. */
function soften(photo: HTMLCanvasElement) {
  const ctx = photo.getContext("2d")!;
  const fade = ctx.createLinearGradient(0, 0, photo.width * 0.24, 0);
  fade.addColorStop(0, "#000");
  fade.addColorStop(1, "transparent");
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, photo.width, photo.height);
}

export class Strip {
  readonly group = new Group();
  private readonly front: ReturnType<typeof sheet>;
  private readonly back: ReturnType<typeof sheet>;
  private readonly photos: Record<Kind, HTMLCanvasElement>;
  private bills: Bill[];

  constructor(photos: Record<Kind, HTMLCanvasElement>, bills: Bill[], planes: Plane[]) {
    this.photos = photos;
    for (const photo of Object.values(photos)) soften(photo);
    this.bills = bills;
    const width = TICKET * bills.length;
    this.front = sheet(width, TALL, DENSITY, (ctx) => this.each(ctx, (bill) => this.drawFront(ctx, bill)));
    this.back = sheet(width, TALL, 2, (ctx) => this.each(ctx, (bill) => this.drawBack(ctx, bill)));
    const materials = [this.front, this.back].map(({ texture }) => {
      texture.wrapS = RepeatWrapping;
      return new MeshPhysicalMaterial({ map: texture, roughness: 0.66, specularIntensity: 0.2, alphaTest: 0.5, alphaToCoverage: true, clippingPlanes: planes, clipShadows: true });
    });
    const mesh = new Mesh(ribbon(), materials);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  /** How many tickets have run past, to the right. */
  run(tickets: number) {
    const share = -tickets / this.bills.length;
    this.front.texture.offset.x = this.back.texture.offset.x = share - Math.floor(share);
  }

  setBills(bills: Bill[]) {
    this.bills = bills;
    this.front.again();
    this.back.again();
  }

  private each(ctx: CanvasRenderingContext2D, draw: (bill: Bill) => void) {
    this.bills.forEach((bill, i) => {
      ctx.save();
      ctx.translate(i * TICKET, 0);
      ctx.beginPath();
      ctx.rect(0, 0, TICKET, TALL);
      ctx.clip();
      draw(bill);
      this.punch(ctx);
      ctx.restore();
    });
  }

  /** Where one ticket ends and the next begins: a bite above and below, and holes between them. */
  private punch(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    const hole = (x: number, y: number, r: number) => {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    };
    for (const x of [0, TICKET]) {
      hole(x, 0, 15);
      hole(x, TALL, 15);
      for (let y = 30; y <= TALL - 30; y += 15) hole(x, y, 3.6);
    }
    ctx.fill();
    ctx.restore();
  }

  private paper(ctx: CanvasRenderingContext2D, { kind }: Bill, stubLeft = false) {
    const paper = paperOf(kind);
    ctx.fillStyle = papers[paper];
    ctx.fillRect(0, 0, TICKET, TALL);
    ctx.fillStyle = papers[stubOf(paper)];
    ctx.fillRect(stubLeft ? 0 : TICKET - STUB, 0, STUB, TALL);
    ctx.fillStyle = INK;
  }

  private drawFront(ctx: CanvasRenderingContext2D, bill: Bill) {
    this.paper(ctx, bill);
    const main = TICKET - STUB;
    ctx.drawImage(this.photos[bill.kind], main - PHOTO.width, 0, PHOTO.width, PHOTO.height);
    const room = { maxLines: 3, maxHeight: TALL - 44, maxCap: 46 };
    const width = main - PHOTO.width - 22;
    const { height } = layoutPoster(bill.title, width, room);
    drawTitle(ctx, bill.title, 22, (TALL - height) / 2, width, room);
    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(main, 8);
    ctx.lineTo(main, TALL - 8);
    ctx.stroke();
    // The stub reads from the foot up, as on a real one.
    ctx.translate(main + STUB / 2, TALL / 2);
    ctx.rotate(-Math.PI / 2);
    drawText(ctx, bill.day, 0, -16, 16, "center");
    drawPoster(ctx, bill.time, 0, 26, 32, 105, "center");
    ctx.restore();
  }

  private drawBack(ctx: CanvasRenderingContext2D, bill: Bill) {
    this.paper(ctx, bill);
    // Seen from behind, left is right.
    ctx.translate(TICKET, 0);
    ctx.scale(-1, 1);
    drawTitle(ctx, "Sino Ticket", STUB + 34, 44, TICKET - STUB - 72, { maxLines: 2, maxHeight: TALL - 88, maxCap: 60 });
  }
}

/** The organiser's pass on its strap, by the sign-in page. What you type is printed on it, and it can be swung. */
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Path, RepeatWrapping, Shape, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { lettersReady } from "../brand/letters";
import { INK, papers } from "../brand/tokens";
import { Room, Spring, clamp, drawPoster, drawText, drawTitle, paperStuff, sheet, thick } from "./kit";

export type Printed = { role: string; email: string; blank: string };

const W = 400;
const H = 246;
/** From the middle of the card up to the point it swings from. */
const ARM = 620;

export class Pass {
  private readonly room: Room;
  private readonly canvas: HTMLCanvasElement;
  private readonly swinging = new Group();
  private readonly card = new Group();
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly angle = new Spring(0, 26, 0.16);
  private readonly turn = new Spring(0, 34, 0.42);
  private readonly drop = new Spring(0, 60, 0.62);
  private printed: Printed;
  private face!: ReturnType<typeof sheet>;
  private frame = 0;
  private last = 0;
  private fresh = true;
  private stop: (() => void)[] = [];

  private constructor(canvas: HTMLCanvasElement, printed: Printed) {
    this.canvas = canvas;
    this.printed = printed;
    this.room = new Room(canvas, { wall: 70 });
  }

  static async open(canvas: HTMLCanvasElement, printed: Printed) {
    await lettersReady();
    const pass = new Pass(canvas, printed);
    pass.build();
    pass.listen();
    return pass;
  }

  private build() {
    const shape = new Shape();
    const [x, y, r] = [W / 2, H / 2, 26];
    shape.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
    shape.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
    shape.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
    const slit = new Path();
    const [half, high] = [36, 9];
    const at = y - 25;
    slit.moveTo(-half, at - high).absarc(-half, at, high, Math.PI * 1.5, Math.PI / 2, true);
    slit.lineTo(half, at + high).absarc(half, at, high, Math.PI / 2, -Math.PI / 2, true);
    slit.lineTo(-half, at - high);
    shape.holes.push(slit);

    this.face = sheet(W, H, 3, (ctx) => this.draw2D(ctx));
    const edge = paperStuff({ color: papers.soleil });
    const card = new Mesh(thick(shape, W, H, 9), [paperStuff({ map: this.face.texture }), edge, edge]);
    card.castShadow = card.receiveShadow = true;
    this.card.add(card);

    const steel = new MeshStandardMaterial({ color: "#dfe2ea", metalness: 1, roughness: 0.22, envMapIntensity: 2.4 });
    const ring = new Mesh(new TorusGeometry(16, 3.6, 16, 40), steel);
    ring.position.set(0, at + 13, 0);
    ring.rotation.y = 1.15;
    const pin = new Mesh(new CapsuleGeometry(5, 15, 8, 20), steel);
    pin.position.set(0, at + 40, 0);
    const collar = new Mesh(new CylinderGeometry(12, 12, 7, 32), steel);
    collar.position.set(0, at + 49, 0);
    const clip = new Mesh(new RoundedBoxGeometry(78, 36, 17, 4, 6), new MeshStandardMaterial({ color: "#2a2831", roughness: 0.45 }));
    clip.position.set(0, at + 70, 0);
    this.card.add(ring, pin, collar, clip);

    const length = 1400;
    const band = sheet(66, 280, 3, (ctx) => {
      ctx.fillStyle = papers.tomate;
      ctx.fillRect(0, 0, 66, 280);
      ctx.fillStyle = "rgba(22,20,26,.05)";
      for (let i = 0; i < 280; i += 4) ctx.fillRect(0, i, 66, 2);
      ctx.fillStyle = INK;
      ctx.translate(33 + 12.5, 140);
      ctx.rotate(-Math.PI / 2);
      drawPoster(ctx, "SinoTicket", 0, 0, 25, 105, "center");
    });
    band.texture.wrapT = RepeatWrapping;
    band.texture.repeat.y = length / 280;
    const side = paperStuff({ color: papers.tomate });
    const front = paperStuff({ map: band.texture });
    const strap = new Mesh(new BoxGeometry(66, length, 4), [side, side, side, side, front, front]);
    strap.position.set(0, at + 84 + length / 2, 0);
    strap.castShadow = true;
    for (const m of [clip, pin, collar, ring]) m.castShadow = true;

    this.card.add(strap);
    this.card.position.y = -ARM;
    this.swinging.add(this.card);
    this.room.scene.add(this.swinging);
    if (!this.calm) {
      this.drop.value = 1;
      this.angle.velocity = 0.5;
    }
  }

  private draw2D(ctx: CanvasRenderingContext2D) {
    const { role, email, blank } = this.printed;
    ctx.fillStyle = papers.soleil;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(22,20,26,.13)";
    ctx.beginPath();
    ctx.roundRect(24, 66, 116, 146, 14);
    ctx.fill();

    const typed = email.trim();
    ctx.fillStyle = INK;
    ctx.globalAlpha = typed ? 1 : 0.34;
    const letter = /[\p{L}\p{N}]/u.exec(typed)?.[0];
    if (letter) drawPoster(ctx, letter, 82, 169, 60, 116, "center");
    else {
      ctx.beginPath();
      ctx.arc(82, 121, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(82, 194, 37, Math.PI, 0);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawTitle(ctx, role, 160, 70, 216, { maxLines: 1, maxCap: 66, maxHeight: 90 });
    ctx.fillRect(160, 166, 216, 3);
    ctx.globalAlpha = typed ? 1 : 0.5;
    const text = typed || blank;
    ctx.font = '600 17px "Instrument Sans"';
    let short = text;
    while (ctx.measureText(short).width > 216 && short.length > 4) short = `${short.replace("…", "").slice(0, -1)}…`;
    drawText(ctx, short, 160, 198, 17);
    ctx.globalAlpha = 1;
  }

  print(printed: Printed) {
    const typed = printed.email !== this.printed.email;
    this.printed = printed;
    this.face.again();
    this.fresh = true;
    if (typed) this.nudge(0.09);
  }

  /** A small push for a letter, a big one for a "no". */
  nudge(strength: number) {
    if (this.calm) return;
    this.angle.velocity += strength * (this.angle.velocity >= 0 ? 1 : -1);
    this.turn.velocity += strength * 2.4;
  }

  private listen() {
    const on = <K extends keyof WindowEventMap>(type: K, act: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(type, act);
      this.stop.push(() => window.removeEventListener(type, act));
    };
    let held: number | null = null;
    const grab = (e: PointerEvent) => {
      held = e.clientX;
      this.canvas.setPointerCapture(e.pointerId);
    };
    this.canvas.addEventListener("pointerdown", grab);
    this.stop.push(() => this.canvas.removeEventListener("pointerdown", grab));
    on("pointermove", (e) => {
      if (this.calm) return;
      if (held !== null) {
        this.angle.goal = clamp((e.clientX - held) / ARM, -0.42, 0.42);
        this.turn.goal = clamp((e.clientX - held) / 260, -1.1, 1.1);
      } else if (e.pointerType === "mouse") this.turn.goal = (e.clientX / window.innerWidth - 0.4) * 0.5;
    });
    const release = () => {
      if (held === null) return;
      held = null;
      this.angle.goal = this.turn.goal = 0;
    };
    on("pointerup", release);
    on("pointercancel", release);

    const size = new ResizeObserver(() => {
      if (!this.canvas.clientWidth || !this.canvas.clientHeight) return;
      this.room.resize(this.canvas.clientWidth, this.canvas.clientHeight);
      this.fresh = true;
    });
    size.observe(this.canvas);
    this.stop.push(() => size.disconnect());
    this.last = performance.now();
    const step = (now: number) => {
      this.frame = requestAnimationFrame(step);
      this.draw((now - this.last) / 1000);
      this.last = now;
    };
    this.frame = requestAnimationFrame(step);
  }

  private draw(dt: number) {
    const springs = [this.angle, this.turn, this.drop];
    if (!this.room.width || (!this.fresh && springs.every((s) => s.resting))) return;
    this.fresh = false;
    for (const s of springs) s.step(dt);
    const { width, height } = this.room;
    const size = Math.min((width * 0.8) / W, (height * 0.62) / H, 1.25);
    this.swinging.scale.setScalar(size);
    // Low enough that the clip and some of the strap are always seen.
    this.swinging.position.set(0, ARM * size - height * 0.13 + this.drop.value * height * 0.9, 10);
    this.swinging.rotation.z = this.angle.value;
    this.card.rotation.y = this.turn.value - 0.1;
    this.room.render();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    for (const stop of this.stop) stop();
    this.room.dispose();
  }
}

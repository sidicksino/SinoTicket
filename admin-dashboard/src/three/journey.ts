/**
 * The way of one ticket down the landing page: the strip it is printed on, its seat, the printer, the code on its back, the door.
 * Every station of the page keeps a place free (`Slots`); the ticket travels from one to the next as you scroll.
 */
import {
  BoxGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Plane,
  PlaneGeometry,
  Raycaster,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { drawCode } from "../brand/code";
import { lettersReady } from "../brand/letters";
import { standIn } from "../brand/prints";
import { INK, KINDS, papers, type Kind } from "../brand/tokens";
import { Room, Spring, between, clamp, drawPoster, drawText, drawTitle, mix, print, sheet, ticketModel, type TicketModel } from "./kit";
import { COIL, PHOTO, Strip, TICKET, type Bill } from "./strip";

export type SlotName = "hero" | "seats" | "print" | "code" | "door";
export type Slots = Record<SlotName, HTMLElement>;
export type Words = { title: string; day: string; time: string; venue: string; section: string; sectionName: string; seat: string; scan: string; welcome: string; bills: Bill[] };

const PAPER = "rose";
const STUB = "soleil";
const W = 292;
const H = 424;
const FOOT = 96;
const DENSITY = 3;

/** The hall: who is already sitting, seat by seat. */
const ROWS = 5;
const COLUMNS = 8;
const TAKEN = [2, 3, 6, 10, 13, 17, 19, 20, 24, 26, 30, 31, 34, 37, 38];
export const FIRST_SEAT = 12;
export const isTaken = (seat: number) => TAKEN.includes(seat);

/** How far the coil stands back, so that its front lies near the page and not in your face. */
const RISEN = 200;

type Box = { x: number; y: number; width: number; height: number };

export class Journey {
  private readonly room: Room;
  private readonly canvas: HTMLCanvasElement;
  private readonly slots: Slots;
  private readonly calm: boolean;
  private readonly onSeat: (seat: number) => void;

  private strip!: Strip;
  private hall = new Group();
  private seats!: InstancedMesh;
  private people!: InstancedMesh;
  private printer = new Group();
  private ticket!: TicketModel;
  private stamp!: Mesh;
  private beam!: Mesh;
  private front!: ReturnType<typeof sheet>;
  private back!: ReturnType<typeof sheet>;
  private words: Words;
  private photo!: HTMLCanvasElement;
  private photos!: Record<Kind, HTMLCanvasElement>;
  private readonly mouth = new Plane(new Vector3(0, -1, 0), 0);
  /** The hall stays on its own sheet: nothing of it shows on the one above or below. */
  private readonly ceiling = new Plane(new Vector3(0, -1, 0), 0);
  private readonly floor = new Plane(new Vector3(0, 1, 0), 0);

  private readonly stripFloor = new Plane(new Vector3(0, 1, 0), 0);

  private seat = FIRST_SEAT;
  private hovered = 0;
  private readonly tiltX = new Spring(0, 60, 0.8);
  private readonly tiltY = new Spring(0, 60, 0.8);
  /** How far the strip has run, in tickets. */
  private readonly run = new Spring(0, 30, 1);
  private readonly lift = new Spring(1, 190, 0.45);
  private frame = 0;
  private last = 0;
  private seen = "";
  private stop: (() => void)[] = [];

  private constructor(canvas: HTMLCanvasElement, slots: Slots, words: Words, onSeat: (seat: number) => void) {
    this.canvas = canvas;
    this.slots = slots;
    this.words = words;
    this.onSeat = onSeat;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.room = new Room(canvas);
  }

  static async open(canvas: HTMLCanvasElement, slots: Slots, words: Words, onSeat: (seat: number) => void) {
    await lettersReady();
    const journey = new Journey(canvas, slots, words, onSeat);
    const [photo, ...photos] = await Promise.all([print(standIn("Music", "b"), W, 168, 40), ...KINDS.map((kind) => print(standIn(kind, "a"), PHOTO.width, PHOTO.height, 0))]);
    journey.photo = photo;
    journey.photos = Object.fromEntries(KINDS.map((kind, i) => [kind, photos[i]])) as Record<Kind, HTMLCanvasElement>;
    journey.build();
    await journey.room.warm();
    journey.listen();
    return journey;
  }

  /* ---------- Objects ---------- */

  private build() {
    const { scene } = this.room;
    this.strip = new Strip(this.photos, this.words.bills, [this.stripFloor]);
    // It runs in once, and then waits for your hand.
    if (!this.calm) this.run.value = -2.4;
    this.buildHall();
    this.buildPrinter();
    this.buildTicket();
    scene.add(this.strip.group, this.hall, this.printer, this.ticket.group);
  }

  private buildHall() {
    const dark = (color: string, roughness = 0.75) => new MeshStandardMaterial({ color, roughness });
    const at = (geometry: BoxGeometry | SphereGeometry | CapsuleGeometry | RoundedBoxGeometry, x: number, y: number, z: number) => geometry.translate(x, y, z);

    const chair = mergeGeometries([
      at(new RoundedBoxGeometry(34, 11, 30, 3, 4), 0, 14, 0),
      at(new RoundedBoxGeometry(34, 36, 9, 3, 4), 0, 30, 15),
      at(new RoundedBoxGeometry(6, 20, 26, 3, 3), -20, 18, 2),
      at(new RoundedBoxGeometry(6, 20, 26, 3, 3), 20, 18, 2),
    ])!;
    const person = mergeGeometries([at(new CapsuleGeometry(12, 13, 6, 14).rotateZ(Math.PI / 2), 0, 41, 3), at(new SphereGeometry(10.5, 20, 16), 0, 63, 2)])!;
    this.seats = new InstancedMesh(chair, dark("#ffffff", 0.6), ROWS * COLUMNS);
    this.people = new InstancedMesh(person, dark("#4b4757"), TAKEN.length);
    this.seats.castShadow = this.seats.receiveShadow = this.people.castShadow = true;

    const slab = new Mesh(new RoundedBoxGeometry(500, 24, 110, 3, 6), dark("#2f2c38"));
    slab.position.set(0, 12, -330);
    const edge = new Mesh(new BoxGeometry(484, 3, 3), new MeshBasicMaterial({ color: "#ffffff" }));
    edge.position.set(0, 21, -274);
    const frame = new Mesh(new RoundedBoxGeometry(356, 158, 12, 3, 5), dark("#3a3645"));
    frame.position.set(0, 112, -362);
    const picture = sheet(340, 142, 3, (ctx) => this.drawScreen(ctx));
    const screen = new Mesh(new PlaneGeometry(340, 142), new MeshBasicMaterial({ map: picture.texture }));
    screen.position.set(0, 112, -355);
    this.redrawScreen = () => picture.again((ctx) => this.drawScreen(ctx));

    const box = dark("#35323f");
    const cone = dark("#1b1a21");
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const speaker = new Mesh(new RoundedBoxGeometry(48, 50, 40, 3, 5), box);
        speaker.position.set(side * 216, 49 + i * 52, -350);
        const hole = new Mesh(new CylinderGeometry(16, 16, 3, 28).rotateX(Math.PI / 2), cone);
        hole.position.set(side * 216, 49 + i * 52, -329);
        this.hall.add(speaker, hole);
      }
    this.hall.add(slab, edge, frame, screen, this.seats, this.people);
    this.hall.traverse((object) => {
      const { material } = object as Mesh;
      if (material) (material as MeshStandardMaterial).clippingPlanes = [this.ceiling, this.floor];
    });
    this.placeSeats();
  }
  private redrawScreen = () => {};

  private drawScreen(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = papers[PAPER];
    ctx.fillRect(0, 0, 340, 142);
    ctx.fillStyle = INK;
    drawTitle(ctx, this.words.title, 18, 18, 304, { maxHeight: 108, maxLines: 2, maxCap: 62 });
  }

  private where(seat: number): [number, number] {
    const column = (seat - 1) % COLUMNS;
    const row = Math.floor((seat - 1) / COLUMNS);
    // Rows bend a little around the stage.
    const x = (column - 3.5) * 52 + (column < 4 ? -17 : 17);
    return [x, -186 + row * 68 - (x * x) / 1500];
  }

  private placeSeats() {
    const matrix = new Matrix4();
    const free = new Color("#8d889b");
    const taken = new Color("#3a3744");
    const mine = new Color(papers[PAPER]);
    let person = 0;
    for (let seat = 1; seat <= ROWS * COLUMNS; seat++) {
      const [x, z] = this.where(seat);
      const own = seat === this.seat;
      const up = own ? this.lift.value * 9 : seat === this.hovered ? 5 : 0;
      matrix.makeTranslation(x, up, z);
      this.seats.setMatrixAt(seat - 1, matrix);
      this.seats.setColorAt(seat - 1, own ? mine : isTaken(seat) ? taken : free);
      if (isTaken(seat)) this.people.setMatrixAt(person++, matrix);
    }
    this.seats.instanceMatrix.needsUpdate = true;
    this.seats.instanceColor!.needsUpdate = true;
  }

  private buildPrinter() {
    const body = new Mesh(new RoundedBoxGeometry(420, 92, 120, 5, 22), new MeshStandardMaterial({ color: "#26242d", roughness: 0.42 }));
    const lip = new Mesh(new RoundedBoxGeometry(336, 12, 46, 3, 5), new MeshStandardMaterial({ color: "#0c0b0f", roughness: 0.5 }));
    lip.position.set(0, -45, 0);
    const lamp = new Mesh(new CylinderGeometry(6, 6, 4, 24).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: papers.pelouse }));
    lamp.position.set(172, 12, 60);
    body.castShadow = true;
    this.printer.add(body, lip, lamp);
  }

  private buildTicket() {
    this.front = sheet(W, H, DENSITY, (ctx) => this.drawFront(ctx));
    this.back = sheet(W, H, DENSITY, (ctx) => this.drawBack(ctx));
    this.ticket = ticketModel({ width: W, height: H, split: H - FOOT, upright: true, corner: 20, bite: 12, hole: 5 }, PAPER, STUB, this.front.texture, this.back.texture, new Group());

    const word = sheet(230, 92, DENSITY, (ctx) => this.drawStamp(ctx));
    this.redrawStamp = () => word.again((ctx) => this.drawStamp(ctx));
    this.stamp = new Mesh(new PlaneGeometry(230, 92), new MeshStandardMaterial({ map: word.texture, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.stamp.position.set(0, -14, 5.6);
    this.stamp.rotation.z = 0.16;
    this.ticket.main.add(this.stamp);

    this.beam = new Mesh(new CapsuleGeometry(2.4, W + 50, 6, 12).rotateZ(Math.PI / 2), new MeshBasicMaterial({ color: "#ff3b30" }));
    this.beam.position.z = -14;
    this.ticket.group.add(this.beam);
  }
  private redrawStamp = () => {};

  private drawFront(ctx: CanvasRenderingContext2D) {
    const { title, day, time, venue, section, sectionName, seat } = this.words;
    ctx.fillStyle = papers[PAPER];
    ctx.fillRect(0, 0, W, H - FOOT);
    ctx.fillStyle = papers[STUB];
    ctx.fillRect(0, H - FOOT, W, FOOT);
    ctx.fillStyle = INK;
    ctx.drawImage(this.photo, 0, H - FOOT - 168, W, 168);
    drawText(ctx, day, 20, 38, 14);
    drawText(ctx, time, W - 20, 38, 14, "right");
    const tall = drawTitle(ctx, title, 20, 54, W - 40, { maxLines: 3, maxHeight: 104, maxCap: 50 });
    drawText(ctx, venue, 20, 54 + tall + 24, 14);
    drawText(ctx, section, 20, H - 57, 14);
    drawPoster(ctx, sectionName, 20, H - 21, 24, 128);
    drawText(ctx, seat, W - 20, H - 57, 14, "right");
    drawPoster(ctx, String(this.seat), W - 20, H - 21, 24, 128, "right");
  }

  private drawBack(ctx: CanvasRenderingContext2D) {
    const { scan, sectionName, seat } = this.words;
    ctx.fillStyle = papers[PAPER];
    ctx.fillRect(0, 0, W, H - FOOT);
    ctx.fillStyle = papers[STUB];
    ctx.fillRect(0, H - FOOT, W, FOOT);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(36, 40, W - 72, W - 72, 14);
    ctx.fill();
    ctx.fillStyle = INK;
    drawCode(ctx, 55, 59, W - 110);
    drawText(ctx, scan, W / 2, 294, 14, "center");
    drawPoster(ctx, `${sectionName} · ${seat} ${this.seat}`, W / 2, H - 36, 22, 95, "center");
  }

  private drawStamp(ctx: CanvasRenderingContext2D) {
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.fillStyle = papers[STUB];
    ctx.beginPath();
    ctx.roundRect(4, 4, 222, 84, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    drawTitle(ctx, this.words.welcome, 24, 25, 182, { maxLines: 1, maxHeight: 42, maxCap: 42 });
  }

  /* ---------- What the page tells it ---------- */

  setWords(words: Words) {
    if (words === this.words) return;
    this.words = words;
    this.front.again();
    this.back.again();
    this.redrawScreen();
    this.redrawStamp();
    this.strip.setBills(words.bills);
    this.seen = "";
  }

  setSeat(seat: number) {
    if (seat === this.seat || isTaken(seat)) return;
    this.seat = seat;
    this.lift.value = this.calm ? 1 : -0.4;
    this.placeSeats();
    this.front.again();
    this.back.again();
    this.seen = "";
  }

  /* ---------- Hands ---------- */

  private listen() {
    const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement | Window, type: K, act: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
      target.addEventListener(type, act as EventListener, options);
      this.stop.push(() => target.removeEventListener(type, act as EventListener, options));
    };

    if (!this.calm)
      on(window, "pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        this.tiltY.goal = (e.clientX / window.innerWidth - 0.5) * 0.62;
        this.tiltX.goal = (e.clientY / window.innerHeight - 0.5) * 0.4;
      });

    // The strip of the first page can be pulled along by hand.
    const { hero, seats } = this.slots;
    let from: { x: number; at: number } | null = null;
    on(hero, "pointerdown", (e) => {
      from = { x: e.clientX, at: this.run.value };
      hero.setPointerCapture(e.pointerId);
    });
    on(hero, "pointermove", (e) => {
      if (from) this.run.goal = from.at + (e.clientX - from.x) / (TICKET * this.strip.group.scale.x);
    });
    const release = () => {
      if (!from) return;
      from = null;
      this.run.goal = this.run.value + this.run.velocity * 0.3;
    };
    on(hero, "pointerup", release);
    on(hero, "pointercancel", release);

    const ray = new Raycaster();
    const seatAt = (e: MouseEvent) => {
      const box = this.canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.room.camera);
      const hit = ray.intersectObjects([this.seats, this.people])[0];
      if (!hit || hit.object !== this.seats) return 0;
      const seat = hit.instanceId! + 1;
      return isTaken(seat) ? 0 : seat;
    };
    on(seats, "pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const seat = seatAt(e);
      if (seat === this.hovered) return;
      this.hovered = seat;
      seats.style.cursor = seat ? "pointer" : "";
      this.placeSeats();
      this.seen = "";
    });
    on(seats, "pointerleave", () => {
      this.hovered = 0;
      this.placeSeats();
      this.seen = "";
    });
    on(seats, "click", (e) => {
      const seat = seatAt(e);
      if (seat) this.onSeat(seat);
    });

    const measure = () => {
      this.room.resize(this.canvas.clientWidth, this.canvas.clientHeight);
      this.seen = "";
    };
    const size = new ResizeObserver(measure);
    size.observe(this.canvas);
    measure();
    // Nothing is drawn while none of it is on the screen.
    const watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? this.play() : this.pause()));
    watch.observe(this.canvas);
    this.stop.push(
      () => size.disconnect(),
      () => watch.disconnect(),
    );
  }

  private play() {
    if (this.frame) return;
    this.last = performance.now();
    const step = (now: number) => {
      this.frame = requestAnimationFrame(step);
      this.draw((now - this.last) / 1000);
      this.last = now;
    };
    this.frame = requestAnimationFrame(step);
  }
  private pause() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  dispose() {
    this.pause();
    for (const stop of this.stop) stop();
    this.room.dispose();
  }

  /* ---------- A frame ---------- */

  private box(name: SlotName, canvas: DOMRect): Box {
    const r = this.slots[name].getBoundingClientRect();
    return { x: r.left + r.width / 2 - canvas.left - canvas.width / 2, y: canvas.top + canvas.height / 2 - r.top - r.height / 2, width: r.width, height: r.height };
  }

  /** Cuts along the horizontal line `y` as you see it, at any depth: the plane goes through your eye. */
  private cut(plane: Plane, y: number, keep: 1 | -1) {
    plane.setComponents(0, keep, (keep * y) / this.room.camera.position.z, -keep * y).normalize();
  }

  private draw(dt: number) {
    const canvas = this.canvas.getBoundingClientRect();
    const springs = [this.tiltX, this.tiltY, this.run, this.lift];
    const lifting = !this.lift.resting;
    for (const s of springs) s.step(dt);
    if (lifting) this.placeSeats();

    const key = `${canvas.top}|${this.slots.hero.getBoundingClientRect().top}|${this.slots.seats.getBoundingClientRect().height}`;
    if (key === this.seen && springs.every((s) => s.resting) && !lifting) return;
    this.seen = key;

    const tall = canvas.height;
    const tiltX = this.tiltX.value;
    const tiltY = this.tiltY.value;
    const [hero, hall, printed, code, door] = (["hero", "seats", "print", "code", "door"] as const).map((name) => this.box(name, canvas));

    // The strip of tickets. It runs on while you scroll away from it.
    const first = this.slots.hero.closest('[role="region"]')!.getBoundingClientRect();
    const away = this.calm ? 0 : clamp((canvas.top - first.top) / tall, 0, 1.2);
    const size = Math.min(hero.width / COIL.width, hero.height / COIL.height);
    const { group: strip } = this.strip;
    strip.visible = first.bottom > canvas.top;
    this.cut(this.stripFloor, canvas.top + tall / 2 - first.bottom, 1);
    // It stands on the foot of the sheet, and dips a little below it.
    strip.position.set(hero.x, hero.y - (hero.height - COIL.height * size) / 2 - 22 * size, -RISEN * size);
    strip.scale.setScalar(size);
    strip.rotation.set(0.13 + tiltX * 0.3, -0.1 + tiltY * 0.35, -0.07);
    this.strip.run(this.run.value + away * 1.6);

    // The hall lies back like a floor seen from the balcony.
    this.hall.visible = Math.abs(hall.y) < tall / 2 + hall.height;
    const room = Math.min(hall.width / 500, hall.height / 520);
    const sheet = this.slots.seats.closest("section")!.getBoundingClientRect();
    this.cut(this.ceiling, canvas.top + tall / 2 - sheet.top, -1);
    this.cut(this.floor, canvas.top + tall / 2 - sheet.bottom, 1);
    this.hall.scale.setScalar(room);
    this.hall.position.set(hall.x, hall.y - 84 * room, -40);
    this.hall.rotation.set(0.82 + tiltX * 0.16, tiltY * 0.22, 0);

    // The printer, and the ticket coming out of it.
    const fit = (box: Box) => Math.min((box.width * 0.86) / W, (box.height * 0.94) / H);
    const scale = Math.min((printed.width * 0.86) / 420, (printed.height * 0.96) / (H + 84));
    const top = printed.y + ((H + 84) / 2 - 46) * scale;
    this.printer.visible = Math.abs(printed.y) < tall / 2 + printed.height;
    this.printer.position.set(printed.x, top, 20);
    this.printer.scale.setScalar(scale);

    const out = this.calm ? 1 : between(printed.y, -tall * 0.5, -tall * 0.06);
    const mouth = top - 44 * scale;
    const start: Box = { ...printed, y: mouth - (H / 2) * scale + (1 - out) * (H + 6) * scale };

    // From the printer to the code, and on to the door.
    const share = (a: Box, b: Box) => (a.y - b.y === 0 ? 0 : clamp(a.y / (a.y - b.y)));
    const one = this.calm ? (share(printed, code) > 0.5 ? 1 : 0) : between(share(printed, code), 0.16, 0.86);
    const two = this.calm ? (share(code, door) > 0.5 ? 1 : 0) : between(share(code, door), 0.2, 0.8);
    const { group, main, stub, materials } = this.ticket;
    const place = (axis: "x" | "y") => mix(mix(start[axis], code[axis], one), door[axis], two);
    group.position.set(place("x"), place("y"), 20 + Math.sin(one * Math.PI) * 120 + Math.sin(two * Math.PI) * 120);
    group.scale.setScalar(mix(mix(scale, fit(code), one), fit(door), two));
    const loose = clamp(one * 4);
    group.rotation.set(tiltX * 0.6 * loose, Math.PI * one + Math.PI * two + (tiltY * 0.8 - 0.12) * loose, mix(0, -0.05, one) + mix(0, 0.1, two));

    const inside = one === 0 && out < 1;
    this.mouth.constant = mouth;
    for (const material of materials) material.clippingPlanes = inside ? [this.mouth] : null;
    group.visible = out > 0.001;

    // The scanner's light runs over the code once.
    const read = this.calm ? 0 : clamp((code.y / tall + 0.06) / 0.26);
    this.beam.visible = one === 1 && read > 0 && read < 1;
    this.beam.position.y = mix(H / 2 - 30, -20, read);

    // At the door the stub comes off, and the ticket is stamped.
    const torn = this.calm ? two : between(door.y / tall, -0.2, 0.1);
    stub.position.set(torn * 26, -torn * 34, torn * 34);
    stub.rotation.set(torn * 0.3, torn * -0.35, torn * -0.2);
    const hit = this.calm ? two : clamp((door.y / tall + 0.12) / 0.07);
    this.stamp.visible = hit > 0;
    this.stamp.scale.setScalar(mix(1.7, 1, hit));
    (this.stamp.material as MeshStandardMaterial).opacity = hit;
    main.rotation.z = torn * 0.02;

    this.room.render();
  }
}


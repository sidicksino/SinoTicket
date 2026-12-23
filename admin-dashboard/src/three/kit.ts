/**
 * What every 3D scene of the site shares. One unit is one CSS pixel on the plane z = 0, and the origin is the
 * middle of the canvas, so an object can be put exactly where the page keeps room for it.
 */
import {
  CanvasTexture,
  DirectionalLight,
  ExtrudeGeometry,
  Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShadowMaterial,
  Shape,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Path,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { ink, plate, type StandIn } from "../brand/prints";
import { layoutPoster, posterLine, type PosterCut, type PosterOptions } from "../brand/poster";
import { INK, papers, type Paper } from "../brand/tokens";
import { ticketPath, type TicketShape } from "../brand/ticketPath";

const FOV = 26;

export function supports3D() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

export class Room {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 10, 12000);
  readonly renderer: WebGLRenderer;
  private readonly key = new DirectionalLight(0xffffff, 1.7);
  width = 0;
  height = 0;

  /** `wall`: how far behind the objects the page lies, on which they throw their shadow. */
  constructor(canvas: HTMLCanvasElement, { wall = 90, shadow = 0.26 } = {}) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.localClippingEnabled = true;

    const pmrem = new PMREMGenerator(this.renderer);
    const studio = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(studio, 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    studio.dispose();
    pmrem.dispose();

    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 7;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 1.5;
    this.scene.add(this.key, this.key.target);

    const back = new Mesh(new PlaneGeometry(9000, 9000), new ShadowMaterial({ opacity: shadow }));
    back.position.z = -wall;
    back.receiveShadow = true;
    this.scene.add(back);
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.position.z = height / 2 / Math.tan((FOV * Math.PI) / 360);
    this.camera.far = this.camera.position.z + 3000;
    this.camera.updateProjectionMatrix();
    this.key.position.set(-width * 0.22, height * 0.5, 1500);
    const { camera } = this.key.shadow;
    const half = Math.max(width, height) * 0.62;
    camera.left = camera.bottom = -half;
    camera.right = camera.top = half;
    camera.near = 100;
    camera.far = 3200;
    camera.updateProjectionMatrix();
  }

  /** Prepares every material now, also of what is not in sight yet, so that the first scroll does not stop for it. */
  warm() {
    return this.renderer.compileAsync(this.scene, this.camera);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.traverse((object) => {
      const mesh = object as Mesh;
      mesh.geometry?.dispose();
      for (const material of [mesh.material ?? []].flat() as Material[]) {
        (material as MeshStandardMaterial).map?.dispose();
        material.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}

/* ---------- What is printed ---------- */

/** A canvas you draw on in CSS pixels, `density` times as sharp. */
export function sheet(width: number, height: number, density: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const again = (next = draw) => {
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = INK;
    next(ctx);
    texture.needsUpdate = true;
  };
  again();
  return { texture, again };
}

export function drawTitle(ctx: CanvasRenderingContext2D, title: string, x: number, y: number, width: number, options?: PosterOptions) {
  const layout = layoutPoster(title, width, options);
  for (const line of layout.lines) {
    ctx.save();
    ctx.translate(x + line.left * line.scaleX, y + line.top + line.cap);
    ctx.scale(line.scaleX, 1);
    ctx.font = `${line.fontSize}px ${line.fontFamily}`;
    ctx.fillText(line.text, 0, 0);
    ctx.restore();
  }
  return layout.height;
}

/** One line in poster letters; `y` is the foot of the letters. */
export function drawPoster(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, cap: number, cut: PosterCut, align: "left" | "right" | "center" = "left") {
  const line = posterLine(text, cap, cut);
  ctx.font = `${line.fontSize}px ${line.fontFamily}`;
  const from = align === "right" ? x - line.width : align === "center" ? x - line.width / 2 : x;
  ctx.fillText(text.toLocaleUpperCase("fr").replace(/'/g, "’"), from + line.left, y);
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign = "left") {
  ctx.font = `600 ${size}px "Instrument Sans"`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

/** The photograph in one ink, ready to be laid on a sheet. */
export async function print(standIn: StandIn, width: number, height: number, melt: number) {
  const canvas = document.createElement("canvas");
  ink(canvas, await plate(standIn.file), standIn, { width, height, melt });
  return canvas;
}

/* ---------- Paper ---------- */

const BEVEL = 2.2;

/** Thick paper: rounded edges, and a front and a back that can be printed. The texture lies over `width` × `height`. */
export function thick(shape: Shape, width: number, height: number, depth: number, bevel = BEVEL): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 20 });
  geometry.translate(0, 0, -depth / 2 + bevel);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5);
  // The first half of the lids is the back, the second the front.
  const [lids, sides] = geometry.groups.map((g) => ({ ...g }));
  geometry.clearGroups();
  geometry.addGroup(0, lids.count / 2, 1);
  geometry.addGroup(lids.count / 2, lids.count / 2, 0);
  geometry.addGroup(sides.start, sides.count, 2);
  return geometry;
}

export const paperStuff = (look: { map?: CanvasTexture; color?: string }) => new MeshPhysicalMaterial({ roughness: 0.7, metalness: 0, specularIntensity: 0.14, ...look });

/** The outline of the logo as a flat shape, with its middle at the origin. */
function outline(shape: TicketShape): Shape {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${ticketPath(shape)}"/></svg>`);
  const points = (paths[0].subPaths[0] as Path).getPoints(14).map((p) => new Vector2(p.x - shape.width / 2, shape.height / 2 - p.y));
  // Neighbours on the same spot would tear the rounded edge open.
  const clean = points.filter((p, i) => p.distanceTo(points[(i + 1) % points.length]) > 0.05);
  return new Shape(clean);
}

export type TicketModel = { group: Object3D; main: Mesh; stub: Mesh; materials: Material[] };

/** A ticket in two parts that can come apart. */
export function ticketModel(shape: TicketShape, paper: Paper, stub: Paper, front: CanvasTexture, back: CanvasTexture | null, parent: Object3D, depth = 9): TicketModel {
  if (back) {
    // Seen from behind, left is right.
    back.wrapS = RepeatWrapping;
    back.repeat.x = -1;
  }
  const faces = [paperStuff({ map: front }), back ? paperStuff({ map: back }) : null];
  const build = (part: "main" | "stub", side: Paper) => {
    const edge = paperStuff({ color: papers[side] });
    const mesh = new Mesh(thick(outline({ ...shape, part }), shape.width, shape.height, depth), [faces[0]!, faces[1] ?? edge, edge]);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const main = build("main", paper);
  const torn = build("stub", stub);
  parent.add(main, torn);
  const materials = [...new Set([main, torn].flatMap((m) => m.material as Material[]))];
  return { group: parent, main, stub: torn, materials };
}

/* ---------- Motion ---------- */

/** Follows a goal like something with weight. `bounce` 1 comes to rest without swinging past it. */
export class Spring {
  velocity = 0;
  goal: number;
  value: number;
  private readonly stiffness: number;
  private readonly bounce: number;
  constructor(value: number, stiffness = 120, bounce = 1) {
    this.value = this.goal = value;
    this.stiffness = stiffness;
    this.bounce = bounce;
  }
  step(dt: number) {
    const drag = 2 * Math.sqrt(this.stiffness) * this.bounce;
    for (let left = Math.min(dt, 0.064); left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.velocity += ((this.goal - this.value) * this.stiffness - this.velocity * drag) * h;
      this.value += this.velocity * h;
    }
    if (Math.abs(this.velocity) < 0.0004 && Math.abs(this.goal - this.value) < 0.0004) {
      this.value = this.goal;
      this.velocity = 0;
    }
    return this.value;
  }
  get resting() {
    return this.velocity === 0 && this.value === this.goal;
  }
}

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => {
  const v = clamp(t);
  return v * v * (3 - 2 * v);
};
/** How far `v` has come from `a` to `b`, softly. */
export const between = (v: number, a: number, b: number) => ease((v - a) / (b - a));

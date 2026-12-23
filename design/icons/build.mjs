// Picks the icons the app uses out of Lucide (ISC licence, https://lucide.dev) and writes each as one SVG path.
//   node design/icons/build.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const USE = {
  back: "chevron-left", next: "chevron-right", out: "arrow-up-right",
  close: "x", check: "check", search: "search", bell: "bell", pin: "map-pin", clock: "clock",
  share: "share", ticket: "ticket", user: "user-round", lock: "lock-keyhole", mail: "mail", phone: "phone",
  eye: "eye", eyeOff: "eye-off", auto: "sun-moon", signOut: "log-out", camera: "camera",
  torch: "flashlight", torchOff: "flashlight-off", download: "download", offline: "wifi-off", retry: "rotate-cw",
  qr: "qr-code", scan: "scan-line", shield: "shield-check", card: "credit-card", mobile: "smartphone",
  info: "info", alert: "circle-alert", hourglass: "hourglass", megaphone: "megaphone", home: "house", flip: "refresh-ccw",
};
const dir = new URL("../../node_modules/lucide-react/dist/esm/icons/", import.meta.url);
const n = (v) => +(+v).toFixed(3);

// A path may start with a relative "m", which is only right when it stands alone.
const absolute = (d) =>
  d.replace(/^m\s*(-?(?:\d*\.\d+|\d+))[\s,]*(-?(?:\d*\.\d+|\d+))\s*/, (_, x, y) => `M${x} ${y}~`).replace(/~(?=[-.\d])/, "l").replace("~", "");

const toPath = ([tag, a]) => {
  if (tag === "path") return absolute(a.d);
  if (tag === "line") return `M${n(a.x1)} ${n(a.y1)}L${n(a.x2)} ${n(a.y2)}`;
  if (tag === "circle") return `M${n(a.cx - a.r)} ${n(a.cy)}a${n(a.r)} ${n(a.r)} 0 1 0 ${n(2 * a.r)} 0a${n(a.r)} ${n(a.r)} 0 1 0 ${n(-2 * a.r)} 0`;
  if (tag === "rect") {
    const [x, y, w, h] = [a.x ?? 0, a.y ?? 0, a.width, a.height].map(Number);
    const r = Number(a.rx ?? a.ry ?? 0);
    return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${n(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  }
  if (tag === "polyline" || tag === "polygon") return "M" + a.points.trim().split(/\s+/).join("L").replace(/,/g, " ") + (tag === "polygon" ? "z" : "");
  throw new Error("unknown shape " + tag);
};

const out = {};
for (const [name, file] of Object.entries(USE)) {
  const url = new URL(file + ".mjs", dir);
  if (!existsSync(url)) throw new Error("no icon " + file);
  let icon = await import(url);
  // A renamed icon only points to its new file.
  const moved = readFileSync(url, "utf8").match(/from '(\.\/[\w-]+\.mjs)'/)?.[1];
  if (moved) icon = await import(new URL(moved, dir));
  const node = icon.__iconData?.node ?? icon.__iconNode;
  if (!node) throw new Error("cannot read icon " + file);
  out[name] = node.map(toPath).join("");
}
writeFileSync(
  new URL("../../components/ui/icons.ts", import.meta.url),
  `// Written by design/icons/build.mjs from Lucide (ISC licence, https://lucide.dev/license). Do not edit by hand.\n\nexport const icons = {\n${Object.entries(out).map(([k, v]) => `  ${k}: "${v}",`).join("\n")}\n} as const;\n\nexport type IconName = keyof typeof icons;\n`,
);
console.log(Object.keys(out).length, "icons");

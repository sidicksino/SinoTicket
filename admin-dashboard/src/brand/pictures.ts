import type { Kind, Paper } from "./tokens";

/** 3D objects from design/3d, copied from the mobile app. */
const files = import.meta.glob<string>("../assets/3d/*.webp", { eager: true, query: "?url", import: "default" });
const at = (name: string) => files[`../assets/3d/${name}.webp`];

/** Width divided by height. */
export const ratio = { seat: 0.7563, stage: 2.1429, hero: 1.2688, roll: 0.537 };

export const seatPicture = (state: "free" | "held" | "taken" | "mine", paper: Paper = "azur") => at(state === "mine" ? `seat-mine-${paper}` : `seat-${state}`);
export const stagePicture = (paper: Paper) => at(`stage-${paper}`);
/** Where the screen lies in the stage pictures, as fractions of the picture. */
export const stageScreen = { left: 0.1387, top: 0.1212, right: 0.8613, bottom: 0.6447 };

/** The object that stands for a kind of event, and how high it stands on a plate of 40. */
export const kindObject: Record<Kind | "All", { src: string; height: number; ratio: number }> = {
  All: { src: at("roll"), height: 50, ratio: 0.537 },
  Music: { src: at("cat-music"), height: 46, ratio: 0.7553 },
  Sports: { src: at("cat-sports"), height: 36, ratio: 1 },
  Cultural: { src: at("cat-cultural"), height: 45, ratio: 0.6829 },
  Business: { src: at("cat-business"), height: 40, ratio: 0.5631 },
  Fashion: { src: at("cat-fashion"), height: 47, ratio: 0.8258 },
};

/** The ticket of the logo, photographed all the way round. The middle picture faces you. */
const turn = import.meta.glob<string>("../assets/3d/hero/*.webp", { eager: true, query: "?url", import: "default" });
export const heroTurn = Object.keys(turn).sort().map((key) => turn[key]);
export const heroFacing = heroTurn[Math.floor(heroTurn.length / 2)];

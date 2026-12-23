/**
 * Photographs that stand in when an event has none, by kind of event. Made by design/prints.py.
 * `top` is where the best part begins, for frames too low to show the whole picture. `cut` is set when
 * something is already in the picture at that height, so its upper edge has to dissolve.
 */
export type StandIn = { file: number; top: number; cut?: boolean };

export const prints = {
  Music: [
    { file: require("./guitar.webp"), top: 0.13, cut: true },
    { file: require("./synth.webp"), top: 0.37 },
  ],
  Sports: [{ file: require("./kick.webp"), top: 0.33, cut: true }],
  Cultural: [
    { file: require("./dancer.webp"), top: 0.14 },
    { file: require("./drum.webp"), top: 0.2, cut: true },
  ],
  Business: [{ file: require("./microphones.webp"), top: 0.2 }],
  Fashion: [{ file: require("./drape.webp"), top: 0.01 }],
  Any: [{ file: require("./crowd.webp"), top: 0.48 }],
} satisfies Record<string, StandIn[]>;

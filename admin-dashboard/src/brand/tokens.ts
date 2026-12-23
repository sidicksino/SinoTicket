/** The same papers and ink as the mobile app (theme/tokens.ts). Everything else about colour is in index.css. */
export const INK = "#16141A";

export const papers = {
  azur: "#4B8BFF",
  rose: "#FF77B7",
  pelouse: "#43CF7C",
  soleil: "#FFC21F",
  tomate: "#FF6A4D",
  lilas: "#B99BFF",
} as const;

export type Paper = keyof typeof papers;

/** Kinds of event, in the order they are shown. */
export const KINDS = ["Music", "Sports", "Cultural", "Business", "Fashion"] as const;
export type Kind = (typeof KINDS)[number];

const byKind: Record<Kind, Paper> = {
  Music: "rose",
  Sports: "pelouse",
  Cultural: "soleil",
  Business: "tomate",
  Fashion: "lilas",
};

/** Every kind of event has its own paper. SinoTicket itself is azur. */
export const paperOf = (category?: string | null): Paper => byKind[category as Kind] ?? "azur";

/** The stub of a ticket is always yellow, except on yellow. */
export const stubOf = (paper: Paper): Paper => (paper === "soleil" ? "tomate" : "soleil");

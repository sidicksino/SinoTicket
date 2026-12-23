/**
 * SinoTicket's look in one sentence: one black ink, printed on coloured paper.
 *
 * - Every kind of event has its own paper, everywhere in the app.
 * - On paper there is a single text colour, the ink. Size and weight make the hierarchy, never grey.
 * - Around the paper the app stays neutral: a bright hall by day, a dark auditorium by night.
 *
 * The papers are also used by the 3D renders. If you change one, change design/3d/lib.py and render again.
 */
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

const BY_CATEGORY: Record<string, Paper> = {
  Music: "rose",
  Sports: "pelouse",
  Cultural: "soleil",
  Business: "tomate",
  Fashion: "lilas",
};

/** The paper an event is printed on. Unknown kinds get the house blue. */
export const paperOf = (category?: string | null): Paper =>
  (category && BY_CATEGORY[category]) || "azur";

/** The stub is always the house yellow; on yellow tickets it is the red of the logo. */
export const stubOf = (paper: Paper): Paper => (paper === "soleil" ? "tomate" : "soleil");

export type Colors = {
  /** The page. */
  ground: string;
  /** A sheet lying on the page. */
  panel: string;
  /** A control or a sheet lying on a panel. */
  raised: string;
  /** A hollow in the page: placeholders, tracks. */
  hollow: string;
  text: string;
  /** Second level of text. Readable at 14 px on ground and panel. On paper it is the ink itself. */
  soft: string;
  /** Placeholders and icons inside a field. */
  faint: string;
  line: string;
  /** Main button. */
  solid: string;
  onSolid: string;
  /** Links and the selected tab. Readable as text. */
  accent: string;
  /** These three are for text and icons on a panel. */
  ok: string;
  warn: string;
  bad: string;
  /** An error written straight on the ground: on paper only the ink is readable. */
  alarm: string;
};

export const schemes: Record<"light" | "dark", Colors> = {
  light: {
    ground: "#ECEDF0",
    panel: "#FFFFFF",
    raised: "#F4F4F6",
    hollow: "#DDDFE4",
    text: INK,
    soft: "#5E5B66",
    faint: "#6C6975",
    line: "rgba(22,20,26,0.13)",
    solid: INK,
    onSolid: "#FFFFFF",
    accent: "#1F5FDB",
    ok: "#0B7A3B",
    warn: "#8A5600",
    bad: "#C4271B",
    alarm: "#C4271B",
  },
  dark: {
    ground: "#111014",
    panel: "#1C1A21",
    raised: "#27242D",
    hollow: "#25222B",
    text: "#F6F4F8",
    soft: "#A7A3B0",
    faint: "#96929F",
    line: "rgba(246,244,248,0.15)",
    solid: "#F6F4F8",
    onSolid: INK,
    accent: "#8DB6FF",
    ok: "#5BE092",
    warn: "#FFCB4A",
    bad: "#FF8B78",
    alarm: "#FF8B78",
  },
};

/** The auditorium: the seat map, the scanner and the ticket held up at the door are always dark. */
export const house = schemes.dark;

/** On paper everything is printed in ink, and what is cut out of the ink shows the paper again. */
export const onPaper = (paper: Paper): Colors => ({
  ground: papers[paper],
  panel: "#FFFFFF",
  raised: "rgba(255,255,255,0.55)",
  hollow: "rgba(22,20,26,0.14)",
  text: INK,
  soft: INK,
  faint: "#6C6975",
  line: "rgba(22,20,26,0.3)",
  solid: INK,
  onSolid: papers[paper],
  accent: INK,
  ok: schemes.light.ok,
  warn: schemes.light.warn,
  bad: schemes.light.bad,
  alarm: INK,
});

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 } as const;

/** Side margin of every page. */
export const GUTTER = 20;

export const radius = { control: 16, panel: 22, ticket: 18 } as const;

export const font = {
  regular: "InstrumentSans_400Regular",
  medium: "InstrumentSans_500Medium",
  semi: "InstrumentSans_600SemiBold",
  bold: "InstrumentSans_700Bold",
} as const;

export const type = {
  caption: { fontSize: 13, lineHeight: 18 },
  small: { fontSize: 14, lineHeight: 20 },
  body: { fontSize: 16, lineHeight: 23 },
  lead: { fontSize: 18, lineHeight: 26 },
  title: { fontSize: 21, lineHeight: 27 },
  large: { fontSize: 27, lineHeight: 33 },
} as const;

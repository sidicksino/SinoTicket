import type { Kind } from "../brand/tokens";
import type { Locale } from "../lib/format";

type Bill = { kind: Kind; title: string; day: string; time: string };
export type FilmWords = { opening: string; bills: Bill[]; venue: string; section: string; seat: string; scan: string; closing: string };

export const filmWords: Record<Locale, FilmWords> = {
  fr: {
    opening: "Ce soir à N’Djamena",
    bills: [
      { kind: "Music", title: "Grand concert", day: "Samedi", time: "20:00" },
      { kind: "Sports", title: "Le derby", day: "Dimanche", time: "16:00" },
      { kind: "Cultural", title: "Festival de danse", day: "Vendredi", time: "18:00" },
      { kind: "Business", title: "La conférence", day: "Mardi", time: "09:00" },
      { kind: "Fashion", title: "Le défilé", day: "Jeudi", time: "19:30" },
    ],
    venue: "N’Djamena",
    section: "Section",
    seat: "Place",
    scan: "Montrez ce code à l’entrée",
    closing: "Votre place vous attend",
  },
  en: {
    opening: "Tonight in N’Djamena",
    bills: [
      { kind: "Music", title: "The big concert", day: "Saturday", time: "20:00" },
      { kind: "Sports", title: "The derby", day: "Sunday", time: "16:00" },
      { kind: "Cultural", title: "Dance festival", day: "Friday", time: "18:00" },
      { kind: "Business", title: "The conference", day: "Tuesday", time: "09:00" },
      { kind: "Fashion", title: "The fashion show", day: "Thursday", time: "19:30" },
    ],
    venue: "N’Djamena",
    section: "Section",
    seat: "Seat",
    scan: "Show this code at the door",
    closing: "Your seat is waiting",
  },
};

import type { Kind } from "../../brand/tokens";
import { KINDS } from "../../brand/tokens";
import type { Texts } from "../../i18n";
import type { EventRow, Section } from "../../lib/events";
import { fromFields, toFields } from "../../lib/format";

/** An event while it is being written. Numbers stay text until they are saved. */
export type DraftTicket = { key: string; category_id?: string; section: string; name: string; price: string; quantity: string; sold: number };
export type DraftAct = { key: string; time: string; name: string };
export type Draft = {
  title: string;
  category: Kind | null;
  day: string;
  time: string;
  venue: string;
  description: string;
  image: string | null;
  tickets: DraftTicket[];
  acts: DraftAct[];
};

let count = 0;
const key = () => `new-${++count}`;
export const newTicket = (): DraftTicket => ({ key: key(), section: "", name: "", price: "", quantity: "", sold: 0 });
export const newAct = (): DraftAct => ({ key: key(), time: "", name: "" });

export function draftOf(event?: EventRow): Draft {
  if (!event) return { title: "", category: null, day: "", time: "", venue: "", description: "", image: null, tickets: [newTicket()], acts: [] };
  return {
    title: event.title,
    category: (KINDS as readonly string[]).includes(event.category) ? (event.category as Kind) : null,
    ...toFields(event.date),
    venue: event.venue_id?._id ?? "",
    description: event.description,
    image: event.imageUrl ?? null,
    tickets: event.ticket_categories.map((k) => ({ key: k.category_id, category_id: k.category_id, section: k.section_id ?? "", name: k.name, price: String(k.price), quantity: String(k.quantity), sold: k.sold })),
    acts: event.artist_lineup.map((a) => ({ key: key(), time: a.time, name: a.name })),
  };
}

export type Part = "event" | "tickets" | "lineup";
export type Problems = {
  event: Partial<Record<"title" | "category" | "day" | "time" | "venue" | "description", string>>;
  tickets: Record<string, Partial<Record<"section" | "name" | "price" | "quantity", string>>>;
  noTickets?: string;
  acts: Record<string, string>;
};
export const noProblems: Problems = { event: {}, tickets: {}, acts: {} };
export const badParts = (p: Problems): Part[] => [
  ...(Object.keys(p.event).length ? (["event"] as const) : []),
  ...(Object.keys(p.tickets).length || p.noTickets ? (["tickets"] as const) : []),
  ...(Object.keys(p.acts).length ? (["lineup"] as const) : []),
];

/** Everything the backend would refuse, and what would leave an event that cannot be sold. */
export function check(draft: Draft, sections: Section[], t: Texts): Problems {
  const e = t.form.error;
  const found: Problems = { event: {}, tickets: {}, acts: {} };
  if (draft.title.trim().length < 3) found.event.title = e.title;
  if (!draft.category) found.event.category = e.kind;
  if (!draft.day) found.event.day = e.day;
  if (!draft.time) found.event.time = e.time;
  if (!draft.venue) found.event.venue = e.venue;
  if (draft.description.trim().length < 10) found.event.description = e.description;

  if (!draft.tickets.length) found.noTickets = e.ticketsNone;
  draft.tickets.forEach((ticket, i) => {
    const wrong: Problems["tickets"][string] = {};
    const before = draft.tickets.slice(0, i);
    const name = ticket.name.trim();
    if (!name) wrong.name = e.ticketName;
    // The backend finds a kind again by its name, so two of the same name would share their sales.
    else if (before.some((b) => b.name.trim().toLowerCase() === name.toLowerCase())) wrong.name = e.sameName;
    // At the checkout the first kind with this section wins: a second one would never be sold.
    if (ticket.section && before.some((b) => b.section === ticket.section)) wrong.section = e.sameSection;
    else if (ticket.section && sections.find((s) => s._id === ticket.section)?.seat_count === 0) wrong.section = e.noSeats;
    if (ticket.price.trim() === "" || !(Number(ticket.price) >= 0)) wrong.price = e.price;
    if (!wrong.section) {
      if (!Number.isInteger(Number(ticket.quantity)) || Number(ticket.quantity) < 1) wrong.quantity = e.count;
      else if (Number(ticket.quantity) < ticket.sold) wrong.quantity = e.belowSold(ticket.sold);
    }
    if (Object.keys(wrong).length) found.tickets[ticket.key] = wrong;
  });
  for (const act of draft.acts) if (!act.name.trim() || !act.time) found.acts[act.key] = e.act;
  return found;
}

/** What the backend receives. `category_id` keeps the sales of a kind of ticket when it is renamed. */
export const payload = (draft: Draft, imageUrl: string | null) => ({
  title: draft.title.trim(),
  description: draft.description.trim(),
  date: fromFields(draft.day, draft.time)!,
  imageUrl,
  venue_id: draft.venue,
  category: draft.category!,
  ticket_categories: draft.tickets.map((ticket) => ({
    ...(ticket.category_id ? { category_id: ticket.category_id } : {}),
    name: ticket.name.trim(),
    price: Number(ticket.price),
    quantity: Number(ticket.quantity),
    ...(ticket.section ? { section_id: ticket.section } : {}),
  })),
  artist_lineup: draft.acts.map((act) => ({ name: act.name.trim(), time: act.time })),
});

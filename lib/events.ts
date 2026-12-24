import type { api } from "@/lib/convex";
import type { FunctionReturnType } from "convex/server";
import type { TFunction } from "i18next";
import { daysUntil, shortMoney } from "./format";

export type EventItem = FunctionReturnType<typeof api.events.list>["events"][number];
export type TicketKind = EventItem["ticket_categories"][number];
export type MyTicket = FunctionReturnType<typeof api.tickets.mine>["tickets"][number];

export const KINDS = ["All", "Music", "Sports", "Cultural", "Business", "Fashion"] as const;
export type Kind = (typeof KINDS)[number];

export const seatsLeft = (kind: TicketKind) => Math.max(0, kind.quantity - kind.sold);

/** Every ticket is gone. An event without tickets is not sold out, its sale has not begun. */
export const isSoldOut = (event: Pick<EventItem, "ticket_categories">) =>
  event.ticket_categories.length > 0 && event.ticket_categories.every((k) => seatsLeft(k) === 0);

/** The price for a poster: "from 25 000 F", or simply the price when there is only one. */
export function priceLabel(event: Pick<EventItem, "ticket_categories">, t: TFunction) {
  if (isSoldOut(event)) return t("home.soldOut");
  const prices = event.ticket_categories.filter((k) => seatsLeft(k) > 0).map((k) => k.price);
  if (!prices.length) return "";
  const lowest = Math.min(...prices);
  if (lowest === 0) return t("home.free");
  return prices.some((p) => p !== lowest) ? t("home.from", { price: shortMoney(lowest) }) : shortMoney(lowest);
}

const HOUR = 3_600_000;
/** A night out does not end at midnight: it is over half a day after its start. */
export const hasPassed = (date: string, now = Date.now()) => Date.parse(date) + 12 * HOUR < now;
/** Doors are open, or about to be: the code is what you need now. */
export const isDoorTime = (date: string, now = Date.now()) => Date.parse(date) - 3 * HOUR < now && !hasPassed(date, now);

/** For someone at a door: what is on now, what is coming, and what began in the last few days, the latest first. */
export function atDoor(events: EventItem[], now = Date.now()) {
  const groups: Record<"now" | "soon" | "lately", EventItem[]> = { now: [], soon: [], lately: [] };
  for (const event of events) groups[isDoorTime(event.date, now) ? "now" : Date.parse(event.date) > now ? "soon" : "lately"].push(event);
  groups.lately.reverse();
  return groups;
}

/** Today, tomorrow, in 8 days. */
export function whenLabel(date: string, t: TFunction, status?: string) {
  const days = daysUntil(date);
  if (status === "Ended" || hasPassed(date)) return t("when.over");
  if (status === "Ongoing" || days < 0) return t("when.now");
  if (days === 0) return t("when.today");
  if (days === 1) return t("when.tomorrow");
  return t("when.inDays", { count: days });
}

/** A ticket you can still go in with. The others are memories. */
export const isAtHand = (ticket: MyTicket) => ticket.status === "Active" && !!ticket.event_id && !hasPassed(ticket.event_id.date);

/** The next event first, and the seats of one event side by side. */
export const byDate = (a: MyTicket, b: MyTicket) =>
  Date.parse(a.event_id?.date ?? "") - Date.parse(b.event_id?.date ?? "") ||
  (a.event_id?._id ?? "").localeCompare(b.event_id?._id ?? "") ||
  (a.seat_id?.number ?? 0) - (b.seat_id?.number ?? 0);

export type Memory = { key: string; outcome: "used" | "missed" | "refunded"; event: MyTicket["event_id"]; date: string; tickets: MyTicket[] };

/** What is left of the tickets that are over: those of one evening together, the latest evening first. */
export function memoriesOf(tickets: MyTicket[]) {
  const all = new Map<string, Memory>();
  for (const ticket of tickets) {
    if (isAtHand(ticket)) continue;
    const outcome = ticket.status === "Used" ? "used" : ticket.status === "Refunded" ? "refunded" : "missed";
    const key = `${ticket.event_id?._id ?? ticket._id} ${outcome}`;
    const known = all.get(key);
    if (known) known.tickets.push(ticket);
    else all.set(key, { key, outcome, event: ticket.event_id, date: ticket.event_id?.date ?? ticket.createdAt, tickets: [ticket] });
  }
  return [...all.values()].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

/** Where you sit: the name of the section, or else the kind of ticket. */
export const sectionOf = (ticket: MyTicket, t: TFunction) =>
  ticket.seat_id?.section_id?.name ?? ticket.event_id?.ticket_categories.find((k) => k.category_id === ticket.category_id)?.name ?? t("wallet.standard");

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ").toLowerCase();

/** Every word that was typed is somewhere in the event: its name, its place, who plays. Accents don't matter. */
export function matches(event: EventItem, query: string) {
  const text = plain([event.title, event.venue_id?.name, event.venue_id?.location, ...event.artist_lineup.map((a) => a.name), event.description].join(" "));
  return plain(query).split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

/** Events that were just on screen, so that opening one never starts with an empty page. */
const seen = new Map<string, EventItem>();
export const keep = (events: EventItem[]) => events.forEach((e) => seen.set(e._id, e));
export const recall = (id: string) => seen.get(id);

/** Acts in the order they come on stage. One that plays after midnight belongs to the end of the night. */
export function running(lineup: EventItem["artist_lineup"]) {
  const at = (time: string) => {
    const m = /^(\d{1,2})\D(\d{2})/.exec(time);
    return m ? ((+m[1] < 6 ? 24 : 0) + +m[1]) * 60 + +m[2] : Infinity;
  };
  return [...lineup].sort((a, b) => at(a.time) - at(b.time) || 0);
}

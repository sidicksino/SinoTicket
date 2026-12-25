import { daysUntil } from "./format";

export type TicketKind = { category_id: string; name: string; price: number; section_id?: string; quantity: number; sold: number };
export type EventRow = {
  _id: string;
  title: string;
  description: string;
  date: string;
  category: string;
  status: "Upcoming" | "Ongoing" | "Ended";
  imageUrl?: string | null;
  venue_id: { _id: string; name: string; location: string; capacity: number } | null;
  artist_lineup: { name: string; time: string }[];
  ticket_categories: TicketKind[];
  /** Who put it in. */
  owner?: { _id: string; name: string } | null;
};
export type Venue = { _id: string; name: string; location: string; capacity: number; admin_id: { _id: string; name: string } | null };
export type Section = {
  _id: string;
  name: string;
  description?: string;
  seat_count?: number;
  parent_section_id?: string | null;
  venue_id: { _id: string; name: string; location: string } | null;
};

const HOUR = 3_600_000;
/** An event is over twelve hours after it began: tonight's stays at hand while it is on. */
export const isOver = (event: { date: string }, now = Date.now()) => new Date(event.date).getTime() + 12 * HOUR < now;
export const isOn = (event: { date: string }, now = Date.now()) => new Date(event.date).getTime() <= now && !isOver(event, now);

/** People have tickets here and still need them. The backend keeps their venue and seats until a week after the event. */
export const needed = (event: EventRow, sections?: string[], now = Date.now()) =>
  new Date(event.date).getTime() + 7 * 24 * HOUR > now && event.ticket_categories.some((k) => k.sold > 0 && (!sections || sections.includes(k.section_id ?? "")));

export const places = (event: EventRow) => event.ticket_categories.reduce((n, k) => n + (k.quantity || 0), 0);
export const sold = (event: EventRow) => event.ticket_categories.reduce((n, k) => n + (k.sold || 0), 0);
/** Tickets sold at the price they have now. */
export const worth = (event: EventRow) => event.ticket_categories.reduce((n, k) => n + (k.sold || 0) * (k.price || 0), 0);
export const share = (part: number, whole: number) => (whole > 0 ? Math.min(100, (part / whole) * 100) : 0);
/** 0.4 % is not nothing, and 99.6 % is not everything. */
export const rounded = (percent: number) => (percent > 0 && percent < 1 ? 1 : percent > 99 && percent < 100 ? 99 : Math.round(percent));

export type Matter =
  | { kind: "noVenue" | "noTickets" | "slow"; event: EventRow; days: number }
  | { kind: "noSection" | "mismatch" | "gone"; event: EventRow; days: number; ticket: TicketKind; seats?: number }
  | { kind: "noSections"; venue: Venue }
  | { kind: "noSeats"; section: Section };

/** Below this share sold, two weeks before the doors open, an event needs help. */
const SLOW = 30;
const SOON = 14;

/** What stands in the way of selling, most pressing first. An event can use sections that are not its organiser's `own` to look after. */
export function matters(events: EventRow[], venues: Venue[], sections: Section[], own = sections): Matter[] {
  const found: Matter[] = [];
  const byId = new Map(sections.map((s) => [s._id, s]));
  for (const event of events.filter((e) => !isOver(e))) {
    const days = daysUntil(event.date);
    if (!event.venue_id) found.push({ kind: "noVenue", event, days });
    if (!event.ticket_categories.length) found.push({ kind: "noTickets", event, days });
    for (const ticket of event.ticket_categories) {
      if (!ticket.section_id) found.push({ kind: "noSection", event, days, ticket });
      else {
        const section = byId.get(ticket.section_id);
        if (!section) found.push({ kind: "gone", event, days, ticket });
        else if (section.seat_count !== undefined && section.seat_count !== ticket.quantity) found.push({ kind: "mismatch", event, days, ticket, seats: section.seat_count });
      }
    }
    if (days <= SOON && places(event) > 0 && share(sold(event), places(event)) < SLOW) found.push({ kind: "slow", event, days });
  }
  for (const venue of venues) if (!sections.some((s) => s.venue_id?._id === venue._id)) found.push({ kind: "noSections", venue });
  for (const section of own) {
    const parent = sections.some((s) => s.parent_section_id === section._id);
    if (section.seat_count === 0 && !parent) found.push({ kind: "noSeats", section });
  }
  return found;
}

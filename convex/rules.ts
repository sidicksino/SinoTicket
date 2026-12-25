import type { Doc, Id } from "./_generated/dataModel";

/**
 * The rules of the sale that the server and the app share. The server enforces them. The app uses them
 * to ask for the right thing, and to explain a refusal in the reader's own language.
 */

/** Seats one person can hold for one event at the same time. */
export const MOST_SEATS = 10;

/** How long a seat is kept for someone who has not paid yet. */
export const HOLD_MS = 15 * 60 * 1000;

/** An event of several days only has its first day as a date. A week later it is over for certain. */
export const OVER_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Why a seat can't be held or paid for. The app recognises these sentences and says them in the reader's
 * language. An app that is installed keeps the ones it was built with, so don't reword them.
 */
export const REFUSED = {
  taken: "Seat is currently not available (already booked or reserved)",
  expired: "Reservation has expired. Please select the seat again.",
  closed: "Ticket sales for this event are closed",
  soldOut: "No tickets of this kind are left",
  tooMany: `You can hold at most ${MOST_SEATS} seats for one event`,
  notOnSale: "This seat is not on sale for this event",
} as const;

/** The reason behind an error message, if it is one of these. */
export const refusalOf = (message: unknown) =>
  (Object.keys(REFUSED) as (keyof typeof REFUSED)[]).find((why) => REFUSED[why] === message);

/**
 * Why an organiser can't delete or change something: people have bought tickets, and still need them.
 * The dashboard translates these. It has its own copy in admin-dashboard/src/lib/refusals.ts, because it is
 * built without this folder; a test compares the two.
 */
export const SOLD = {
  event: "This event has sold tickets, so it can't be deleted",
  kind: "This kind of ticket has been sold, so it can't be removed",
  fewer: "There can't be fewer tickets of a kind than have been sold",
  place: "Tickets have been sold, so their seats can't move to another place",
  venue: "Tickets have been sold for an event at this venue, so it can't be deleted",
  seats: "Tickets have been sold for these seats, so they can't be deleted",
  others: "Another organiser has an event here, so it can't be deleted",
} as const;

type Kind = Doc<"events">["ticket_categories"][number];

/** Tickets are sold until the event starts, or until an admin ends it. */
export const isOnSale = (event: Pick<Doc<"events">, "date" | "status">, now = Date.now()) =>
  event.status !== "Ended" && event.date > now;

/**
 * The kind of ticket a seat is sold as, and so its price. There is no price to fall back on: a seat
 * without a kind is not on sale. Older apps don't say which kind was chosen; they get an answer only
 * when there is no choice to make.
 */
export function kindFor(kinds: Kind[], section: Id<"sections">, chosen?: string) {
  const here = kinds.filter((k) => k.section_id === section);
  if (chosen !== undefined) return here.find((k) => k.category_id === chosen);
  return here.length === 1 ? here[0] : undefined;
}

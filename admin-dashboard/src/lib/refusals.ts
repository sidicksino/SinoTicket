/**
 * Why the backend won't delete or change something, word for word as in convex/rules.ts. `reason` turns
 * them into the reader's language. This dashboard is built without that folder, so it has its own copy; a
 * test in convex/admin.test.ts compares the two.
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

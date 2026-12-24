/// <reference types="vite/client" />
import { convexTest, type TestConvex } from "convex-test";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

// Convex leaves files with two dots in their name alone, so nothing of this is ever deployed.
const modules = import.meta.glob(["./**/*.*s", "!./**/*.*.*"]);

export type Person = ReturnType<TestConvex<typeof schema>["withIdentity"]>;
type Kind = { name: string; price: number; quantity: number; section?: Id<"sections"> };

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Every test starts at noon on the same day, and time only passes when it says so. */
export const NOON = Date.UTC(2027, 0, 10, 12);
beforeEach(() => void vi.useFakeTimers({ now: NOON }));
afterEach(() => void vi.useRealTimers());

/** A hall in N'Djamena, someone who runs it, and two people who want to go out. */
export async function town() {
  const t = convexTest(schema, modules);
  const admin = t.withIdentity({ subject: "admin", name: "Admin", role: "Admin" });
  const amina = t.withIdentity({ subject: "amina", name: "Amina" });
  const bob = t.withIdentity({ subject: "bob", name: "Bob" });
  for (const person of [admin, amina, bob]) await person.mutation(api.users.store, {});

  const addVenue = async (name: string) =>
    (await admin.mutation(api.venues.add, { name, location: "N'Djamena", capacity: 500 })).venue._id;
  const venue = await addVenue("Palais des Arts");

  const addSection = async (name: string, seats = 12, parent?: Id<"sections">) => {
    const added = await admin.mutation(api.sections.add, {
      name,
      venue_id: venue,
      ...(parent ? { parent_section_id: parent } : {}),
    });
    const section_id = added.section._id;
    await admin.action(api.seats.generate, { section_id, start_number: 1, count: seats });
    return section_id;
  };

  const addEvent = async (title: string, kinds: Kind[], startsIn = 7 * DAY) => {
    const { event } = await admin.mutation(api.events.add, {
      title,
      description: "An evening in the hall.",
      date: new Date(Date.now() + startsIn).toISOString(),
      venue_id: venue,
      ticket_categories: kinds.map(({ section, ...kind }) => ({ ...kind, section_id: section })),
    });
    return event;
  };

  const seatsOf = async (section_id: Id<"sections">) =>
    (await t.query(api.seats.list, { section_id, limit: 1000 })).seats.map((s) => s._id);

  const hold = async (
    person: Person,
    event_id: Id<"events">,
    seat_id: Id<"seats">,
    category_id?: string,
  ) =>
    (await person.mutation(api.reservations.reserve, { event_id, seat_id, category_id }))
      .reservation;
  const pay = (person: Person, reservation: { _id: Id<"reservations"> }) =>
    person.mutation(api.tickets.checkout, { reservation_id: reservation._id, payment_method: "Card" });
  const buy = async (...wanted: Parameters<typeof hold>) =>
    await pay(wanted[0], await hold(...wanted));

  const soldOf = async (event_id: Id<"events">) =>
    (await t.query(api.events.get, { id: event_id })).event?.ticket_categories.map((k) => k.sold);

  return { t, admin, amina, bob, venue, addVenue, addSection, addEvent, seatsOf, hold, pay, buy, soldOf };
}

export type Town = Awaited<ReturnType<typeof town>>;

/** Lets time pass. What was planned for then happens. */
export async function wait(t: Town["t"], ms: number) {
  vi.advanceTimersByTime(ms);
  await t.finishInProgressScheduledFunctions();
}

export const refused = (attempt: Promise<unknown>, why: string) =>
  expect(attempt).rejects.toThrow(why);

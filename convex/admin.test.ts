import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { SOLD as TRANSLATED } from "../admin-dashboard/src/lib/refusals";
import { REFUSED, SOLD } from "./rules";
import { DAY, refused, SECOND, town, wait, type Town } from "./test.setup";

/** A concert in one of two sections, and one ticket that is sold for it. */
async function soldConcert() {
  const all = await town();
  const [floor, balcony] = [await all.addSection("Floor"), await all.addSection("Balcony")];
  const event = await all.addEvent("Concert", [{ name: "Standard", price: 1000, quantity: 12, section: floor }]);
  const [first, second] = await all.seatsOf(floor);
  const { ticket } = await all.buy(all.amina, event._id, first);
  return { ...all, floor, balcony, event, ticket, first, second };
}

const statusOf = (t: Town["t"], id: Id<"reservations">) => t.run(async (ctx) => (await ctx.db.get(id))?.status);

describe("deleting", () => {
  test("an event with a sold ticket stays, even when it is over", async () => {
    const { t, admin, event } = await soldConcert();
    await refused(admin.mutation(api.events.remove, { id: event._id }), SOLD.event);
    await wait(t, 30 * DAY);
    await refused(admin.mutation(api.events.remove, { id: event._id }), SOLD.event);
  });

  test("an event without tickets goes, and nobody goes on holding a seat for it", async () => {
    const { t, admin, amina, addSection, addEvent, seatsOf, hold, pay } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Mistake", [{ name: "Standard", price: 1000, quantity: 12, section: floor }]);
    const held = await hold(amina, event._id, (await seatsOf(floor))[0]);
    await admin.mutation(api.events.remove, { id: event._id });
    expect(await statusOf(t, held._id)).toBe("Expired");
    expect(await amina.query(api.reservations.mine, {})).toMatchObject({ count: 0 });
    await refused(pay(amina, held), REFUSED.closed);
  });

  test("a venue stays while people have tickets for it", async () => {
    const { t, admin, venue, addVenue } = await soldConcert();
    await refused(admin.mutation(api.venues.remove, { id: venue }), SOLD.venue);
    await admin.mutation(api.venues.remove, { id: await addVenue("Another hall") });
    // The concert was in a week, and is over a week after that.
    await wait(t, 15 * DAY);
    await admin.mutation(api.venues.remove, { id: venue });
  });

  test("a section stays with everything above it, and so do its seats", async () => {
    const { t, admin, floor, balcony, first, second, seatsOf, addSection, addEvent, buy, bob } = await soldConcert();
    await refused(admin.mutation(api.sections.remove, { id: floor }), SOLD.seats);
    await refused(admin.action(api.seats.clearSection, { section_id: floor }), SOLD.seats);
    await refused(admin.mutation(api.seats.remove, { id: first }), SOLD.seats);
    expect(await seatsOf(floor)).toHaveLength(12);
    // A seat that nobody bought can go.
    await admin.mutation(api.seats.remove, { id: second });
    expect(await seatsOf(floor)).toHaveLength(11);

    // Sold in a part of the balcony: then the balcony stays too.
    const box = await addSection("Box", 4, balcony);
    const gala = await addEvent("Gala", [{ name: "Box", price: 9000, quantity: 4, section: box }]);
    await buy(bob, gala._id, (await seatsOf(box))[0]);
    await refused(admin.mutation(api.sections.remove, { id: balcony }), SOLD.seats);

    await wait(t, 15 * DAY);
    await admin.mutation(api.sections.remove, { id: balcony });
    await wait(t, SECOND);
    expect(await t.run((ctx) => ctx.db.query("seats").collect())).toHaveLength(11);
  });
});

describe("changing an event", () => {
  type Kinds = NonNullable<Parameters<Town["admin"]["mutation"]>[1]>["ticket_categories"];
  const change = ({ admin, event }: Awaited<ReturnType<typeof soldConcert>>, ticket_categories: Kinds) =>
    admin.mutation(api.events.update, { id: event._id, ticket_categories });

  test("what is sold cannot be taken away", async () => {
    const all = await soldConcert();
    const { floor, balcony, event } = all;
    const { sold, ...standard } = event.ticket_categories[0];
    const vip = { name: "VIP", price: 9000, quantity: 5, section_id: balcony };

    await refused(change(all, []), SOLD.kind);
    await refused(change(all, [vip]), SOLD.kind);
    await refused(change(all, [{ ...standard, section_id: balcony }]), SOLD.place);
    await refused(change(all, [{ ...standard, section_id: null }]), SOLD.place);
    await all.buy(all.bob, event._id, all.second);
    await refused(change(all, [{ ...standard, quantity: 1 }]), SOLD.fewer);

    const changed = await change(all, [vip, { ...standard, name: "Floor", price: 2000, quantity: 2 }]);
    expect(changed.event.ticket_categories).toMatchObject([
      { name: "VIP", sold: 0 },
      { name: "Floor", category_id: standard.category_id, section_id: floor, price: 2000, quantity: 2, sold: 2 },
    ]);
  });

  test("two kinds that swap their names keep their own sales", async () => {
    const all = await soldConcert();
    const { balcony } = all;
    const before = await change(all, [
      all.event.ticket_categories[0],
      { name: "VIP", price: 9000, quantity: 5, section_id: balcony },
    ]);
    const [standard, vip] = before.event.ticket_categories;
    const after = await change(all, [
      { category_id: vip.category_id, name: "Standard", price: 9000, quantity: 5, section_id: balcony },
      { category_id: standard.category_id, name: "VIP", price: 1000, quantity: 12, section_id: standard.section_id },
    ]);
    expect(after.event.ticket_categories).toMatchObject([
      { category_id: vip.category_id, name: "Standard", sold: 0 },
      { category_id: standard.category_id, name: "VIP", sold: 1 },
    ]);
  });

  test("an id that the event does not know gets nobody's sales", async () => {
    const all = await soldConcert();
    const { sold, category_id, ...standard } = all.event.ticket_categories[0];
    await refused(change(all, [{ ...standard, category_id: "made-up" }]), SOLD.kind);
    // Without an id the name decides, as it always has.
    const { event } = await change(all, [standard]);
    expect(event.ticket_categories).toMatchObject([{ category_id, sold: 1 }]);
  });

  test("the venue stays once a ticket is sold, unless it no longer exists", async () => {
    const { t, admin, venue, event, addVenue } = await soldConcert();
    const other = await addVenue("Another hall");
    const move = { id: event._id, venue_id: other };
    await refused(admin.mutation(api.events.update, move), SOLD.place);
    await admin.mutation(api.events.update, { id: event._id, venue_id: venue, title: "Same place" });
    await t.run((ctx) => ctx.db.delete(venue));
    const { sold, ...standard } = event.ticket_categories[0];
    const moved = await admin.mutation(api.events.update, { ...move, ticket_categories: [{ ...standard, section_id: null }] });
    expect(moved.event).toMatchObject({ venue_id: { _id: other }, ticket_categories: [{ sold: 1 }] });
  });

  test("tickets for a section that no longer exists can get another one", async () => {
    const all = await soldConcert();
    const { sold, ...standard } = all.event.ticket_categories[0];
    await all.t.run((ctx) => ctx.db.delete(all.floor));
    const { event } = await change(all, [{ ...standard, section_id: all.balcony }]);
    expect(event.ticket_categories).toMatchObject([{ section_id: all.balcony, sold: 1 }]);
  });

  test("an event nobody has a ticket for can change completely", async () => {
    const { admin, addVenue, addSection, addEvent } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Draft", [{ name: "Standard", price: 1000, quantity: 12, section: floor }]);
    const other = await addVenue("Another hall");
    const { event: changed } = await admin.mutation(api.events.update, {
      id: event._id,
      venue_id: other,
      ticket_categories: [{ name: "Seat", price: 0, quantity: 1 }],
    });
    expect(changed).toMatchObject({ venue_id: { _id: other }, ticket_categories: [{ name: "Seat", sold: 0 }] });
  });
});

test("the dashboard has a translation for every refusal", () => {
  expect(TRANSLATED).toEqual(SOLD);
});

test("somebody who is no admin changes nothing", async () => {
  const { t, amina, event, venue, floor } = await soldConcert();
  for (const person of [amina, t]) {
    const why = person === t ? "Unauthorized" : "Forbidden";
    await refused(person.mutation(api.events.remove, { id: event._id }), why);
    await refused(person.mutation(api.events.update, { id: event._id, title: "Mine now" }), why);
    await refused(person.mutation(api.venues.remove, { id: venue }), why);
    await refused(person.mutation(api.sections.remove, { id: floor }), why);
    await refused(person.action(api.seats.clearSection, { section_id: floor }), why);
  }
});

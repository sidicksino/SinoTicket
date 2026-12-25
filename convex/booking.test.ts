import { describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { MOST_SEATS, REFUSED } from "./rules";
import { DAY, HOUR, MINUTE, NOON, SECOND, refused, town, wait } from "./test.setup";

describe("the price", () => {
  test("a seat costs what its own section costs", async () => {
    const { amina, addSection, addEvent, seatsOf, buy, soldOf } = await town();
    const [floor, vip] = [await addSection("Floor"), await addSection("VIP")];
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 12, section: floor },
      { name: "VIP", price: 50000, quantity: 12, section: vip },
    ]);
    const [standard, best] = event.ticket_categories;

    const { payment, ticket } = await buy(amina, event._id, (await seatsOf(vip))[0], best.category_id);
    expect(payment.amount).toBe(50000);
    expect(ticket.category_id).toBe(best.category_id);
    expect(await soldOf(event._id)).toEqual([0, 1]);

    const cheap = await buy(amina, event._id, (await seatsOf(floor))[0], standard.category_id);
    expect(cheap.payment.amount).toBe(1000);
    expect(await soldOf(event._id)).toEqual([1, 1]);
  });

  test("a seat in a section without a price is not for sale", async () => {
    const { amina, addSection, addEvent, seatsOf, hold } = await town();
    const [floor, balcony] = [await addSection("Floor"), await addSection("Balcony")];
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 12, section: floor },
    ]);
    const [seat] = await seatsOf(balcony);

    await refused(hold(amina, event._id, seat), REFUSED.notOnSale);
    // Nor at the price of another section.
    const cheap = event.ticket_categories[0].category_id;
    await refused(hold(amina, event._id, seat, cheap), REFUSED.notOnSale);
  });

  test("an app that does not say which kind was chosen still pays the price of the seat", async () => {
    const { amina, addSection, addEvent, seatsOf, buy } = await town();
    const [floor, vip] = [await addSection("Floor"), await addSection("VIP")];
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 12, section: floor },
      { name: "VIP", price: 50000, quantity: 12, section: vip },
    ]);
    const { payment } = await buy(amina, event._id, (await seatsOf(vip))[0]);
    expect(payment.amount).toBe(50000);
  });

  test("two prices for one section: the chosen one counts, and no choice is refused", async () => {
    const { amina, addSection, addEvent, seatsOf, hold, buy } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Match", [
      { name: "Adult", price: 3000, quantity: 6, section: floor },
      { name: "Child", price: 1000, quantity: 6, section: floor },
    ]);
    const [first, second] = await seatsOf(floor);
    await refused(hold(amina, event._id, first), REFUSED.notOnSale);
    const child = event.ticket_categories[1].category_id;
    expect((await buy(amina, event._id, second, child)).payment.amount).toBe(1000);
  });

  test("a seat that was held before the kind was kept is paid at its own price", async () => {
    const { t, amina, addSection, addEvent, seatsOf, hold, pay } = await town();
    const [floor, vip] = [await addSection("Floor"), await addSection("VIP")];
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 12, section: floor },
      { name: "VIP", price: 50000, quantity: 12, section: vip },
    ]);
    const held = await hold(amina, event._id, (await seatsOf(vip))[0]);
    await t.run((ctx) => ctx.db.patch(held._id, { category_id: undefined }));
    expect((await pay(amina, held)).payment.amount).toBe(50000);
  });
});

describe("when tickets are sold", () => {
  test("not after the event has started", async () => {
    const { amina, addSection, addEvent, seatsOf, hold } = await town();
    const floor = await addSection("Floor");
    const kinds = [{ name: "Standard", price: 1000, quantity: 12, section: floor }];
    const [seat] = await seatsOf(floor);

    const over = await addEvent("Yesterday", kinds, -DAY);
    await refused(hold(amina, over._id, seat), REFUSED.closed);

    const soon = await addEvent("Tonight", kinds, HOUR);
    vi.setSystemTime(NOON + HOUR);
    await refused(hold(amina, soon._id, seat), REFUSED.closed);
  });

  test("not when an admin has ended the event", async () => {
    const { admin, amina, addSection, addEvent, seatsOf, hold, pay } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Cancelled", [
      { name: "Standard", price: 1000, quantity: 12, section: floor },
    ]);
    const [first, second] = await seatsOf(floor);
    const held = await hold(amina, event._id, first);
    await admin.mutation(api.events.update, { id: event._id, status: "Ended" });
    await refused(hold(amina, event._id, second), REFUSED.closed);
    await refused(pay(amina, held), REFUSED.closed);
  });

  test("a hold ends with the sale, and cannot be paid afterwards", async () => {
    const { t, amina, addSection, addEvent, seatsOf, hold, pay, soldOf } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent(
      "In five minutes",
      [{ name: "Standard", price: 1000, quantity: 12, section: floor }],
      5 * MINUTE,
    );
    const held = await hold(amina, event._id, (await seatsOf(floor))[0]);
    expect(held.expires_at).toBe(event.date);
    await wait(t, 5 * MINUTE);
    await refused(pay(amina, held), REFUSED.closed);
    expect(await soldOf(event._id)).toEqual([0]);
  });

  test("a hold lasts fifteen minutes", async () => {
    const { t, amina, bob, addSection, addEvent, seatsOf, hold, pay } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 12, section: floor },
    ]);
    const [seat] = await seatsOf(floor);
    const held = await hold(amina, event._id, seat);
    await wait(t, 15 * MINUTE - SECOND);
    await refused(hold(bob, event._id, seat), REFUSED.taken);
    await wait(t, 2 * SECOND);
    await refused(pay(amina, held), REFUSED.expired);
    await pay(bob, await hold(bob, event._id, seat));
    await refused(hold(amina, event._id, seat), REFUSED.taken);
  });
});

describe("how many tickets there are", () => {
  test("never more than the event has, and seats on hold count", async () => {
    const { t, amina, bob, addSection, addEvent, seatsOf, hold, pay, buy, soldOf } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 3, section: floor },
    ]);
    const seats = await seatsOf(floor);

    await buy(amina, event._id, seats[0]);
    const held = await hold(amina, event._id, seats[1]);
    await hold(bob, event._id, seats[2]);
    await refused(hold(bob, event._id, seats[3]), REFUSED.soldOut);

    // Who holds a seat can choose it again, and pay.
    await hold(amina, event._id, seats[1]);
    await pay(amina, held);
    await refused(hold(amina, event._id, seats[3]), REFUSED.soldOut);

    // Bob does not pay, so his ticket is there for somebody else.
    await wait(t, 15 * MINUTE + SECOND);
    await buy(amina, event._id, seats[3]);
    await refused(hold(bob, event._id, seats[4]), REFUSED.soldOut);
    expect(await soldOf(event._id)).toEqual([3]);
  });

  test("a seat that is given back can be taken by someone else", async () => {
    const { amina, bob, addSection, addEvent, seatsOf, hold } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 1, section: floor },
    ]);
    const [first, second] = await seatsOf(floor);
    const held = await hold(amina, event._id, first);
    await refused(hold(bob, event._id, second), REFUSED.soldOut);
    await amina.mutation(api.reservations.cancel, { reservation_ids: [held._id] });
    await hold(bob, event._id, second);
  });

  test("each kind has its own number", async () => {
    const { amina, addSection, addEvent, seatsOf, hold } = await town();
    const [floor, vip] = [await addSection("Floor"), await addSection("VIP")];
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 1, section: floor },
      { name: "VIP", price: 50000, quantity: 1, section: vip },
    ]);
    await hold(amina, event._id, (await seatsOf(floor))[0]);
    await hold(amina, event._id, (await seatsOf(vip))[0]);
    await refused(hold(amina, event._id, (await seatsOf(vip))[1]), REFUSED.soldOut);
  });

  test("fewer tickets than are on hold: the first to pay get them", async () => {
    const { admin, amina, bob, addSection, addEvent, seatsOf, hold, pay, soldOf } = await town();
    const floor = await addSection("Floor");
    const event = await addEvent("Concert", [
      { name: "Standard", price: 1000, quantity: 2, section: floor },
    ]);
    const [first, second] = await seatsOf(floor);
    const [hers, his] = [await hold(amina, event._id, first), await hold(bob, event._id, second)];
    await admin.mutation(api.events.update, {
      id: event._id,
      ticket_categories: event.ticket_categories.map(({ sold, ...kind }) => ({ ...kind, quantity: 1 })),
    });
    await pay(amina, hers);
    await refused(pay(bob, his), REFUSED.soldOut);
    expect(await soldOf(event._id)).toEqual([1]);
  });
});

describe("how many seats one person holds", () => {
  test("ten for one event, and holding one of them again is fine", async () => {
    const { amina, bob, addSection, addEvent, seatsOf, hold, pay } = await town();
    const [floor, balcony] = [await addSection("Floor"), await addSection("Balcony")];
    const kinds = [
      { name: "Standard", price: 1000, quantity: 12, section: floor },
      { name: "Balcony", price: 2000, quantity: 12, section: balcony },
    ];
    const event = await addEvent("Concert", kinds);
    const other = await addEvent("Another concert", kinds);
    const [down, up] = [await seatsOf(floor), await seatsOf(balcony)];

    // Half of them in another section: they count together.
    const held = [];
    for (const seat of [...down.slice(0, 5), ...up.slice(0, 5)]) held.push(await hold(amina, event._id, seat));
    expect(held).toHaveLength(MOST_SEATS);
    await refused(hold(amina, event._id, down[5]), REFUSED.tooMany);
    await hold(amina, event._id, down[0]);

    // Somebody else, or another evening, is another matter.
    await hold(bob, event._id, down[5]);
    await hold(amina, other._id, down[0]);

    // What is paid is not on hold any more.
    await pay(amina, held[0]);
    await hold(amina, event._id, down[6]);
  });
});

test("one seat is never sold twice", async () => {
  const { t, amina, bob, addSection, addEvent, seatsOf, hold, pay } = await town();
  const floor = await addSection("Floor");
  const event = await addEvent("Concert", [
    { name: "Standard", price: 1000, quantity: 12, section: floor },
  ]);
  const [seat] = await seatsOf(floor);
  const held = await hold(amina, event._id, seat);
  await refused(hold(bob, event._id, seat), REFUSED.taken);
  await refused(pay(bob, held), "Not your reservation");
  await pay(amina, held);
  await refused(pay(amina, held), "already Completed");
  await refused(hold(bob, event._id, seat), REFUSED.taken);
  expect(await t.run((ctx) => ctx.db.query("tickets").collect())).toHaveLength(1);
  expect(await t.run((ctx) => ctx.db.query("payments").collect())).toHaveLength(1);
});

describe("a seat the hall keeps out of the sale", () => {
  const setUp = async () => {
    const all = await town();
    const floor = await all.addSection("Floor");
    const event = await all.addEvent("Concert", [{ name: "Standard", price: 1000, quantity: 12, section: floor }]);
    const seats = await all.seatsOf(floor);
    const mark = (id: (typeof seats)[number], status: "available" | "reserved" | "booked") => all.admin.mutation(api.seats.update, { id, status });
    const seen = async (id: (typeof seats)[number], event_id?: string) => {
      const { status, by_hand } = (await all.t.query(api.seats.list, { section_id: floor, event_id })).seats.find((s) => s._id === id)!;
      return [status, by_hand];
    };
    return { ...all, event, seats, mark, seen };
  };

  test("is shown as gone and can't be held, until it is given back", async () => {
    const { amina, hold, event, seats, mark, seen } = await setUp();
    for (const status of ["reserved", "booked"] as const) {
      await mark(seats[0], status);
      expect(await seen(seats[0], event._id)).toEqual([status, true]);
      expect(await seen(seats[0])).toEqual([status, true]);
      await refused(hold(amina, event._id, seats[0]), REFUSED.taken);
    }
    expect(await seen(seats[1], event._id)).toEqual(["available", false]);
    await mark(seats[0], "available");
    expect(await seen(seats[0], event._id)).toEqual(["available", false]);
    await hold(amina, event._id, seats[0]);
  });

  test("stays with whoever was already holding or had bought it", async () => {
    const { amina, bob, hold, pay, event, seats, mark, seen } = await setUp();
    const held = await hold(amina, event._id, seats[0]);
    await mark(seats[0], "booked");
    expect(await seen(seats[0], event._id)).toEqual(["reserved", false]);
    await refused(hold(bob, event._id, seats[0]), REFUSED.taken);
    await pay(amina, held);
    expect(await seen(seats[0], event._id)).toEqual(["booked", false]);
  });
});

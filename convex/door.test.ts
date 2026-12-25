import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { DAY, HOUR, NOON, refused, town } from "./test.setup";

/** Two evenings in the same hall, and a cheap ticket for the first one. */
async function twoEvenings() {
  const all = await town();
  const floor = await all.addSection("Floor");
  const cheap = await all.addEvent("Open air", [{ name: "Standard", price: 1000, quantity: 12, section: floor }]);
  const dear = await all.addEvent("Gala", [{ name: "Table", price: 50000, quantity: 12, section: floor }]);
  const { ticket } = await all.buy(all.amina, cheap._id, (await all.seatsOf(floor))[6]);
  const statusOf = async () => (await all.t.run((ctx) => ctx.db.get(ticket._id)))?.status;
  return { ...all, floor, cheap, dear, qr: ticket.qr_code, ticket, statusOf };
}

test("a ticket opens the door of its own event, once", async () => {
  const { admin, cheap, qr, statusOf } = await twoEvenings();
  const first = await admin.mutation(api.tickets.verify, { qr, event_id: cheap._id });
  expect(first).toMatchObject({ valid: true, ticket: { kind: "Standard", seat_id: { number: 7 } } });
  expect(await statusOf()).toBe("Used");
  const again = await admin.mutation(api.tickets.verify, { qr, event_id: cheap._id });
  expect(again).toMatchObject({ valid: false, message: "Already used" });
});

test("a ticket for another event stays outside, and stays good for its own", async () => {
  const { admin, cheap, dear, qr, statusOf } = await twoEvenings();
  const wrong = await admin.mutation(api.tickets.verify, { qr, event_id: dear._id });
  expect(wrong).toMatchObject({ valid: false, message: "Another event", ticket: { event_id: { title: "Open air" } } });
  expect(await statusOf()).toBe("Active");
  expect(await admin.mutation(api.tickets.verify, { qr, event_id: cheap._id })).toMatchObject({ valid: true });
});

test("a scanner that does not say where it is lets nobody in", async () => {
  const { admin, qr, statusOf } = await twoEvenings();
  const scanner = { qr } as Parameters<typeof admin.mutation<typeof api.tickets.verify>>[1];
  await refused(admin.mutation(api.tickets.verify, scanner), "event_id");
  expect(await statusOf()).toBe("Active");
});

test("unknown and refunded tickets are refused", async () => {
  const { t, admin, cheap, qr, ticket } = await twoEvenings();
  const unknown = await admin.mutation(api.tickets.verify, { qr: "SINO_TK_made_up", event_id: cheap._id });
  expect(unknown).toEqual({ valid: false, message: "Invalid ticket" });
  await t.run((ctx) => ctx.db.patch(ticket._id, { status: "Refunded" }));
  expect(await admin.mutation(api.tickets.verify, { qr, event_id: cheap._id })).toMatchObject({ valid: false, message: "Ticket was refunded" });
});

test("only an admin checks tickets", async () => {
  const { t, amina, cheap, qr, statusOf } = await twoEvenings();
  await refused(amina.mutation(api.tickets.verify, { qr, event_id: cheap._id }), "Forbidden");
  await refused(t.mutation(api.tickets.verify, { qr, event_id: cheap._id }), "Unauthorized");
  expect(await statusOf()).toBe("Active");
});

test("a scanner can be set to events that are coming, and to a festival in its third day", async () => {
  const { admin, addEvent } = await town();
  await addEvent("Next month", [], 30 * DAY);
  await addEvent("Tonight", [], HOUR);
  await addEvent("Festival", [], 2 * HOUR);
  vi.setSystemTime(NOON + 2 * DAY);
  const titles = async () => (await admin.query(api.events.door, {})).events.map((e) => e.title);
  expect(await titles()).toEqual(["Tonight", "Festival", "Next month"]);
  vi.setSystemTime(NOON + 8 * DAY);
  expect(await titles()).toEqual(["Next month"]);
});

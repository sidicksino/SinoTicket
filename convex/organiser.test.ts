import { afterEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { SOLD } from "./rules";
import { refused, SECOND, town, wait, type Person, type Town } from "./test.setup";

const rowOf = async (t: Town["t"], id: string) =>
  (await t.run((ctx) => ctx.db.query("users").withIndex("by_user_id", (q) => q.eq("user_id", id)).unique()))!;

/** Someone who may run events, signed in. */
async function organiser(t: Town["t"], id: string) {
  const person = t.withIdentity({ subject: id, name: id, role: "Organiser" });
  await person.mutation(api.users.store, {});
  return person;
}

const night = (venue_id: Id<"venues">, section_id?: Id<"sections">) => ({
  title: "Organised",
  description: "An evening in the hall.",
  date: new Date(Date.now() + 5 * 24 * 3600 * SECOND).toISOString(),
  venue_id,
  ticket_categories: [{ name: "Standard", price: 500, quantity: 12, section_id }],
});

/** The admin's concert and an organiser's, in the same hall, with a ticket sold for each. */
async function twoOrganisers() {
  const all = await town();
  const floor = await all.addSection("Floor");
  const theirs = await all.addEvent("Concert", [{ name: "Standard", price: 1000, quantity: 12, section: floor }]);
  const omar = await organiser(all.t, "omar");
  const { event: own } = await omar.mutation(api.events.add, night(all.venue, floor));
  const [first, second] = await all.seatsOf(floor);
  const sale = await all.buy(all.amina, theirs._id, first);
  const ownSale = await all.buy(all.bob, own._id, second);
  return { ...all, floor, theirs, own, omar, first, sale, ownSale };
}

describe("an organiser", () => {
  test("sees only their own events, buyers and money", async () => {
    const { admin, amina, omar, own, theirs } = await twoOrganisers();
    const titles = async (who: Person) => (await who.query(api.events.managed, {})).events.map((e) => [e.title, e.owner?.name]);
    expect(await titles(omar)).toEqual([["Organised", "omar"]]);
    expect(await titles(admin)).toEqual([["Organised", "omar"], ["Concert", "Admin"]]);
    await refused(amina.query(api.events.managed, {}), "Forbidden");

    const buyers = async (who: Person, status?: string) => (await who.query(api.tickets.listAll, { status })).tickets.map((x) => x.attendee_id?.name);
    expect(await buyers(omar)).toEqual(["Bob"]);
    expect(await buyers(omar, "Active")).toEqual(["Bob"]);
    expect(await buyers(omar, "Used")).toEqual([]);
    expect(await buyers(admin)).toEqual(["Bob", "Amina"]);

    const { stats } = await omar.query(api.dashboard.stats, {});
    expect(stats).toMatchObject({ totalRevenue: 500, totalTickets: 1, totalUsers: 1, totalEvents: 1, latestEvents: [{ _id: own._id }] });
    expect(stats.chartData.at(-1)).toMatchObject({ sales: 500, visitors: 1 });
    expect((await admin.query(api.dashboard.stats, {})).stats).toMatchObject({ totalRevenue: 1500, totalUsers: 4, totalEvents: 2 });

    const doors = async (who: Person) => (await who.query(api.events.door, {})).events.map((e) => e._id);
    expect(await doors(omar)).toEqual([own._id]);
    expect(await doors(admin)).toEqual([own._id, theirs._id]);
    expect(await doors(amina)).toEqual([]);
  });

  test("changes only their own events, and an admin changes them all", async () => {
    const { admin, omar, own, theirs, venue } = await twoOrganisers();
    await refused(omar.mutation(api.events.update, { id: theirs._id, title: "Mine now" }), "not your event");
    await refused(omar.mutation(api.events.remove, { id: theirs._id }), "not your event");
    await omar.mutation(api.events.update, { id: own._id, title: "New title" });
    await admin.mutation(api.events.update, { id: own._id, title: "Admin title" });
    // It still belongs to whoever made it.
    expect((await omar.query(api.events.managed, {})).events).toMatchObject([{ title: "Admin title" }]);
    await refused(omar.mutation(api.events.remove, { id: own._id }), SOLD.event);
    const { event } = await omar.mutation(api.events.add, night(venue));
    await omar.mutation(api.events.remove, { id: event._id });
  });

  test("checks tickets at their own door only", async () => {
    const { t, admin, omar, own, theirs, sale, ownSale } = await twoOrganisers();
    const { qr_code: qr } = sale.ticket;
    await refused(omar.mutation(api.tickets.verify, { qr, event_id: theirs._id }), "Forbidden");
    expect(await omar.mutation(api.tickets.verify, { qr, event_id: own._id })).toMatchObject({ valid: false, message: "Another event" });
    expect((await t.run((ctx) => ctx.db.get(sale.ticket._id)))?.status).toBe("Active");
    expect(await omar.mutation(api.tickets.verify, { qr: ownSale.ticket.qr_code, event_id: own._id })).toMatchObject({ valid: true });
    expect(await admin.mutation(api.tickets.verify, { qr, event_id: theirs._id })).toMatchObject({ valid: true });
  });

  test("changes only their own venues, and an admin changes them all", async () => {
    const { t, admin, amina, omar, venue, floor, first } = await twoOrganisers();
    for (const attempt of [
      omar.mutation(api.venues.update, { id: venue, name: "Mine now" }),
      omar.mutation(api.venues.remove, { id: venue }),
      omar.mutation(api.sections.update, { id: floor, name: "Mine now" }),
      omar.mutation(api.sections.remove, { id: floor }),
      omar.mutation(api.seats.update, { id: first, status: "booked" }),
      omar.mutation(api.seats.remove, { id: first }),
      omar.action(api.seats.generate, { section_id: floor, start_number: 50, count: 1 }),
      omar.action(api.seats.clearSection, { section_id: floor }),
    ])
      await refused(attempt, "Forbidden");
    await refused(omar.mutation(api.sections.add, { name: "Extra", venue_id: venue }), "Not your venue");

    const { venue: own } = await omar.mutation(api.venues.add, { name: "Omar's hall", location: "Moundou", capacity: 50 });
    const { section } = await omar.mutation(api.sections.add, { name: "Floor", venue_id: own._id });
    await omar.action(api.seats.generate, { section_id: section._id, start_number: 1, count: 5 });
    await admin.mutation(api.venues.update, { id: own._id, name: "Better name" });
    await admin.mutation(api.sections.update, { id: section._id, name: "Better floor" });
    await omar.mutation(api.files.generateUploadUrl, {});
    await refused(amina.mutation(api.venues.add, { name: "No", location: "Nowhere", capacity: 1 }), "Forbidden");

    // Whose venue it is, is nobody's business outside the dashboard.
    const ownerFor = async (who: Person) => (await who.query(api.venues.list, { id: own._id })).venues[0].admin_id;
    expect(await ownerFor(omar)).toMatchObject({ name: "omar" });
    expect(await ownerFor(amina)).toBeNull();
    expect((await t.query(api.venues.list, { id: own._id })).venues[0].admin_id).toBeNull();
  });

  test("can't take their venue away from somebody else's event", async () => {
    const { t, admin, seatsOf } = await town();
    const [omar, zara] = [await organiser(t, "omar"), await organiser(t, "zara")];
    const { venue } = await omar.mutation(api.venues.add, { name: "Omar's hall", location: "Moundou", capacity: 50 });
    const add = async (name: string) => (await omar.mutation(api.sections.add, { name, venue_id: venue._id })).section._id;
    const [floor, spare] = [await add("Floor"), await add("Spare")];
    await omar.action(api.seats.generate, { section_id: floor, start_number: 1, count: 12 });
    await zara.mutation(api.events.add, night(venue._id, floor));

    await refused(omar.mutation(api.venues.remove, { id: venue._id }), SOLD.others);
    await refused(omar.mutation(api.sections.remove, { id: floor }), SOLD.others);
    await refused(omar.action(api.seats.clearSection, { section_id: floor }), SOLD.others);
    await refused(omar.mutation(api.seats.remove, { id: (await seatsOf(floor))[0] }), SOLD.others);
    expect(await seatsOf(floor)).toHaveLength(12);
    await omar.mutation(api.sections.remove, { id: spare });
    await admin.mutation(api.venues.remove, { id: venue._id });
  });

  test("does not see the people or give roles", async () => {
    const { t, omar } = await twoOrganisers();
    const { _id: id } = await rowOf(t, "amina");
    await refused(omar.query(api.users.list, {}), "Forbidden");
    await refused(omar.query(api.users.invites, {}), "Forbidden");
    await refused(omar.action(api.users.addOrganiser, { id }), "Forbidden");
    await refused(omar.action(api.users.addOrganiser, { email: "new@example.com" }), "Forbidden");
    await refused(omar.action(api.users.removeOrganiser, { id }), "Forbidden");
    await refused(omar.action(api.users.deleteMe, {}), "still owns");
  });
});

describe("adding an organiser", () => {
  type Account = { email: string; status?: string; role?: string };
  /** Clerk with these accounts. It keeps the roles it is told, unless it is `stubborn`. */
  function clerkWith(people: Record<string, Account>, stubborn = false) {
    vi.stubEnv("CLERK_SECRET_KEY", "sk_test_of_the_tests");
    vi.stubGlobal("fetch", async (address: string, init?: RequestInit) => {
      const [id, metadata] = address.split("/users/")[1].split("/");
      const person = people[id];
      if (!person) return new Response("not found", { status: 404 });
      if (init?.method === "PATCH") {
        expect(metadata).toBe("metadata");
        if (stubborn) return new Response("no", { status: 500 });
        person.role = JSON.parse(String(init.body)).public_metadata.role ?? undefined;
      }
      return Response.json({
        public_metadata: person.role ? { role: person.role } : {},
        primary_email_address_id: "main",
        email_addresses: [{ id: "main", email_address: person.email, verification: { status: person.status ?? "verified" } }],
      });
    });
    return people;
  }
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const signIn = async (t: Town["t"], person: Person) => {
    await person.mutation(api.users.store, {});
    await wait(t, SECOND);
  };
  const waiting = async (admin: Person) => (await admin.query(api.users.invites, {})).invites.map((i) => i.email);

  test("someone with an account, found by name, is one at once and stays one", async () => {
    const { t, admin, amina } = await town();
    const people = clerkWith({ amina: { email: "amina@example.com" } });
    const { users } = await admin.query(api.users.list, { search: "AMÎN" });
    expect(users.map((u) => u.name)).toEqual(["Amina"]);
    expect(await admin.action(api.users.addOrganiser, { id: users[0]._id })).toEqual({ name: "Amina", waiting: false });
    expect(people.amina.role).toBe("Organiser");
    await signIn(t, amina);
    expect((await rowOf(t, "amina")).role).toBe("Organiser");
    expect(await amina.query(api.events.managed, {})).toEqual({ events: [] });

    await admin.action(api.users.removeOrganiser, { id: users[0]._id });
    expect(people.amina.role).toBeUndefined();
    await refused(amina.query(api.events.managed, {}), "Forbidden");
    await signIn(t, amina);
    expect((await rowOf(t, "amina")).role).toBe("member");
  });

  test("an address finds the account that has confirmed it", async () => {
    const { t, admin, amina } = await town();
    clerkWith({ amina: { email: "amina@example.com" } });
    await signIn(t, amina);
    expect(await admin.action(api.users.addOrganiser, { email: " Amina@Example.com " })).toEqual({ name: "Amina", waiting: false });
    expect(await waiting(admin)).toEqual([]);
    await refused(admin.action(api.users.addOrganiser, { email: "amina@" }), "complete email");
  });

  test("an address without an account waits for its first sign-in", async () => {
    const { t, admin } = await town();
    const people = clerkWith({ zara: { email: "Zara@example.com" } });
    for (const _ of [1, 2]) expect(await admin.action(api.users.addOrganiser, { email: "zara@example.com" })).toEqual({ name: null, waiting: true });
    expect(await waiting(admin)).toEqual(["zara@example.com"]);
    const zara = t.withIdentity({ subject: "zara", name: "Zara" });
    await zara.mutation(api.users.store, {});
    expect(await zara.action(api.users.refresh, {})).toEqual({ role: "Organiser" });
    expect(people.zara.role).toBe("Organiser");
    expect(await waiting(admin)).toEqual([]);
  });

  test("not for an address that is not confirmed, or after it was cancelled", async () => {
    const { t, admin } = await town();
    const people = clerkWith({ thief: { email: "zara@example.com", status: "unverified" } });
    await admin.action(api.users.addOrganiser, { email: "zara@example.com" });
    const thief = t.withIdentity({ subject: "thief" });
    await thief.mutation(api.users.store, { email: "zara@example.com" });
    expect(await thief.action(api.users.refresh, {})).toEqual({ role: "member" });
    const { invites } = await admin.query(api.users.invites, {});
    expect(invites).toHaveLength(1);
    await refused(thief.mutation(api.users.cancelInvite, { id: invites[0]._id }), "Forbidden");
    await admin.mutation(api.users.cancelInvite, { id: invites[0]._id });
    people.thief.status = "verified";
    expect(await thief.action(api.users.refresh, {})).toEqual({ role: "member" });
  });

  test("an admin stays an admin, even one we have not heard about yet", async () => {
    const { t, admin } = await town();
    const people = clerkWith({ bob: { email: "bob@example.com", role: "Admin" } });
    const { _id: id } = await rowOf(t, "bob");
    await refused(admin.action(api.users.addOrganiser, { id }), "is an admin");
    await refused(admin.action(api.users.removeOrganiser, { id }), "is an admin");
    expect(people.bob.role).toBe("Admin");
  });

  test("nothing changes when Clerk says no", async () => {
    const { t, admin, amina } = await town();
    vi.spyOn(console, "error").mockImplementation(() => {});
    clerkWith({ amina: { email: "amina@example.com" } }, true);
    await refused(admin.action(api.users.addOrganiser, { id: (await rowOf(t, "amina"))._id }), "could not be changed");
    expect((await rowOf(t, "amina")).role).toBeUndefined();
    await admin.action(api.users.addOrganiser, { email: "amina@example.com" });
    await signIn(t, amina);
    expect((await rowOf(t, "amina")).role).toBe("member");
    expect(await waiting(admin)).toEqual(["amina@example.com"]);
  });
});

test("the placeholder admin of the demo data hands everything over, and only to an admin", async () => {
  const { t, admin, addEvent, venue } = await town();
  await addEvent("Concert", []);
  const placeholder = await t.run(async (ctx) => {
    const id = await ctx.db.insert("users", { user_id: "seed_admin_001", email: "admin@sinoticket.com", name: "Sino Admin", is_verified: true, push_tokens: [], preferences: {} });
    await ctx.db.patch(venue, { admin_id: id });
    for (const event of await ctx.db.query("events").collect()) await ctx.db.patch(event._id, { admin_id: id });
    return id;
  });
  const boss = await rowOf(t, "admin");
  const buyer = await rowOf(t, "amina");
  await t.run(async (ctx) => {
    await ctx.db.patch(boss._id, { email: "boss@example.com", is_verified: true, role: "Admin" });
    await ctx.db.patch(buyer._id, { email: "amina@example.com", is_verified: true });
  });
  await expect(t.mutation(internal.seed.handOver, { admin_email: "amina@example.com" })).rejects.toThrow("not an admin");
  expect(await t.mutation(internal.seed.handOver, { admin_email: "boss@example.com" })).toEqual({ events: 1, venues: 1 });
  expect((await admin.query(api.events.managed, {})).events[0].owner?._id).toBe(boss._id);
  expect(await t.run((ctx) => ctx.db.get(placeholder))).toBeNull();
  expect(await t.mutation(internal.seed.handOver, { admin_email: "boss@example.com" })).toEqual({ events: 0, venues: 0 });
});

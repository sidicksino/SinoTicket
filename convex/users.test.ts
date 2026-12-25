import { afterEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { refused, SECOND, town, wait, type Town } from "./test.setup";

const rowOf = (t: Town["t"], id: string) =>
  t.run((ctx) => ctx.db.query("users").withIndex("by_user_id", (q) => q.eq("user_id", id)).unique());

/** Clerk's own answer about a person, instead of the real one. */
function clerkSays(people: Record<string, { email?: string; status?: string; role?: string }>) {
  vi.stubEnv("CLERK_SECRET_KEY", "sk_test_of_the_tests");
  const clerk = vi.fn(async (address: string | URL | Request) => {
    const person = people[decodeURIComponent(String(address).split("/").pop()!)];
    if (!person) return new Response("not found", { status: 404 });
    return Response.json({
      public_metadata: person.role ? { role: person.role } : {},
      primary_email_address_id: "main",
      email_addresses: [
        { id: "other", email_address: "other@example.com", verification: { status: "verified" } },
        ...(person.email ? [{ id: "main", email_address: person.email, verification: { status: person.status ?? "verified" } }] : []),
      ],
    });
  });
  vi.stubGlobal("fetch", clerk);
  return clerk;
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("whose account it is", () => {
  test("an address that the app sends opens nobody's account", async () => {
    const { t, venue } = await town();
    await t.run(async (ctx) => {
      const admin = (await ctx.db.query("users").withIndex("by_user_id", (q) => q.eq("user_id", "admin")).unique())!;
      await ctx.db.patch(admin._id, { email: "boss@example.com", is_verified: true, role: "Admin" });
    });
    const thief = t.withIdentity({ subject: "thief" });
    const { user } = await thief.mutation(api.users.store, { email: "boss@example.com", name: "Boss" });
    expect(user).toMatchObject({ user_id: "thief", email: "", is_verified: false, role: "member" });
    expect(await rowOf(t, "admin")).toMatchObject({ email: "boss@example.com", role: "Admin" });
    await refused(thief.mutation(api.venues.remove, { id: venue }), "Forbidden");
    // Not on a second visit either.
    await thief.mutation(api.users.store, { email: "boss@example.com" });
    expect(await rowOf(t, "thief")).toMatchObject({ email: "" });
  });

  test("nor does an address in the token, verified or not", async () => {
    const { t } = await town();
    await t.run(async (ctx) => {
      const amina = (await ctx.db.query("users").withIndex("by_user_id", (q) => q.eq("user_id", "amina")).unique())!;
      await ctx.db.patch(amina._id, { email: "amina@example.com", is_verified: true, role: "Admin" });
    });
    const claims = { email: "Amina@Example.com" };
    const doubtful = await t.withIdentity({ subject: "x", ...claims, emailVerified: false }).mutation(api.users.store, {});
    expect(doubtful.user).toMatchObject({ email: "", is_verified: false, role: "member" });
    const verified = await t.withIdentity({ subject: "y", ...claims, emailVerified: true }).mutation(api.users.store, {});
    expect(verified.user).toMatchObject({ email: "amina@example.com", is_verified: true, role: "member" });
    expect(await rowOf(t, "amina")).toMatchObject({ role: "Admin" });
  });

  test("the same person keeps one account", async () => {
    const { t, amina } = await town();
    const before = await rowOf(t, "amina");
    await amina.mutation(api.users.store, { name: "Somebody else" });
    expect(await rowOf(t, "amina")).toMatchObject({ _id: before!._id, name: "Amina" });
  });
});

describe("what Clerk says", () => {
  test("the verified address and the role are kept", async () => {
    const { t, amina } = await town();
    const clerk = clerkSays({ amina: { email: "Amina@Example.com", role: "Admin" } });
    await amina.mutation(api.users.store, {});
    await wait(t, SECOND);
    expect(clerk).toHaveBeenCalledOnce();
    expect(await rowOf(t, "amina")).toMatchObject({ email: "amina@example.com", is_verified: true, role: "Admin" });
    expect(await t.query(api.users.checkExists, { email: "amina@example.com" })).toEqual({ exists: true });
  });

  test("a role that was taken away is gone at the next sign-in", async () => {
    const { t, amina } = await town();
    clerkSays({ amina: { role: "Admin" } });
    await amina.mutation(api.users.store, {});
    await wait(t, SECOND);
    expect((await rowOf(t, "amina"))?.role).toBe("Admin");
    clerkSays({ amina: {} });
    await amina.mutation(api.users.store, {});
    await wait(t, SECOND);
    expect((await rowOf(t, "amina"))?.role).toBe("member");
  });

  test("an address that is not verified is not kept", async () => {
    const { t, amina } = await town();
    clerkSays({ amina: { email: "someone@example.com", status: "unverified" } });
    await amina.mutation(api.users.store, {});
    await wait(t, SECOND);
    expect(await rowOf(t, "amina")).toMatchObject({ email: "", is_verified: false });
  });

  test("no answer changes nothing", async () => {
    const { t, amina } = await town();
    clerkSays({ amina: { email: "amina@example.com", role: "Admin" } });
    await amina.mutation(api.users.store, {});
    await wait(t, SECOND);
    vi.spyOn(console, "error").mockImplementation(() => {});
    clerkSays({});
    await amina.mutation(api.users.store, {});
    await wait(t, SECOND);
    expect(await rowOf(t, "amina")).toMatchObject({ email: "amina@example.com", role: "Admin" });
  });
});

test("the command line finds people by a confirmed address or by their id", async () => {
  const { t } = await town();
  await t.run(async (ctx) => {
    for (const user of await ctx.db.query("users").collect()) {
      if (user.user_id === "amina") await ctx.db.patch(user._id, { email: "amina@example.com", is_verified: true });
      if (user.user_id === "bob") await ctx.db.patch(user._id, { email: "bob@example.com", is_verified: false });
    }
  });
  const setRole = (who: { email?: string; user_id?: string }) => t.mutation(internal.users.setRole, { ...who, role: "admin" });
  expect(await setRole({ email: " Amina@example.com" })).toMatchObject({ user_id: "amina", isAdmin: true });
  expect(await setRole({ user_id: "bob" })).toMatchObject({ user_id: "bob", isAdmin: true });
  await refused(setRole({ email: "bob@example.com" }), "has signed in yet");
  await refused(setRole({}), "Say who it is");

  await t.run(async (ctx) => {
    for (const user of await ctx.db.query("users").collect()) await ctx.db.patch(user._id, { email: "amina@example.com", is_verified: true });
  });
  await refused(setRole({ email: "amina@example.com" }), "Several accounts");
});

describe("deleting an account", () => {
  const clerkDeletes = (status = 200) => {
    vi.stubEnv("CLERK_SECRET_KEY", "sk_test_of_the_tests");
    const clerk = vi.fn(async (_address: string | URL | Request, _init?: RequestInit) => Response.json({}, { status }));
    vi.stubGlobal("fetch", clerk);
    return clerk;
  };
  const night = async () => {
    const here = await town();
    const section = await here.addSection("VIP");
    const event = await here.addEvent("Concert", [{ name: "VIP", price: 5000, quantity: 12, section }]);
    return { ...here, event, seats: await here.seatsOf(section) };
  };

  test("nothing about the person is left, and what was sold stays sold", async () => {
    const { t, admin, amina, bob, event, seats, buy, hold, soldOf } = await night();
    await amina.mutation(api.users.update, { phone_number: "+235 66 00 00 00", push_token: "ExponentPushToken[amina]" });
    await buy(bob, event._id, seats[2]);
    await buy(amina, event._id, seats[0]);
    await hold(amina, event._id, seats[1]);
    const before = (await rowOf(t, "amina"))!;
    const clerk = clerkDeletes();
    await amina.action(api.users.deleteMe, {});

    expect(clerk).toHaveBeenCalledOnce();
    expect(clerk.mock.calls[0][0]).toBe("https://api.clerk.com/v1/users/amina");
    expect(clerk.mock.calls[0][1]?.method).toBe("DELETE");
    const left = await t.run(async (ctx) => ({
      row: await ctx.db.get(before._id),
      phones: await ctx.db.query("push_tokens").collect(),
      notes: await ctx.db.query("notifications").collect(),
    }));
    expect(left.row).toEqual({ _id: before._id, _creationTime: before._creationTime, user_id: `deleted_${before._id}`, email: "", name: "Deleted account", is_verified: false, push_tokens: [] });
    expect(left.phones).toEqual([]);
    expect(left.notes.map((note) => note.user_id)).toEqual(["bob"]);

    expect(await soldOf(event._id)).toEqual([2]);
    const { tickets } = await admin.query(api.tickets.listAll, {});
    expect(tickets.map((ticket) => ticket.attendee_id?.name)).toEqual([undefined, "Bob"]);
    expect((await admin.query(api.users.list, {})).users.map((user) => user.name).sort()).toEqual(["Admin", "Bob"]);
    expect((await admin.query(api.dashboard.stats, {})).stats.totalUsers).toBe(2);
    await refused(hold(bob, event._id, seats[0]), "");
    await hold(bob, event._id, seats[1]);
  });

  test("who never bought anything leaves no row", async () => {
    const { t, amina } = await town();
    clerkDeletes(404);
    await amina.action(api.users.deleteMe, {});
    expect(await t.run((ctx) => ctx.db.query("users").collect())).toHaveLength(2);
  });

  test("nothing is lost when Clerk says no", async () => {
    const { t, amina } = await town();
    vi.spyOn(console, "error").mockImplementation(() => {});
    clerkDeletes(500);
    await refused(amina.action(api.users.deleteMe, {}), "could not be deleted");
    expect(await rowOf(t, "amina")).toMatchObject({ name: "Amina" });
  });

  test("not for an admin, for who owns a venue, or for a stranger", async () => {
    const { t, admin } = await town();
    const clerk = clerkDeletes();
    await refused(admin.action(api.users.deleteMe, {}), "admin's account");
    await refused(t.withIdentity({ subject: "admin" }).action(api.users.deleteMe, {}), "still owns");
    await refused(t.action(api.users.deleteMe, {}), "Unauthorized");
    expect(clerk).not.toHaveBeenCalled();
  });
});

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

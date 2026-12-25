import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type ActionCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  cleanEmail,
  fail,
  getCurrentUser,
  goneId,
  isAdminRole,
  isGone,
  isOrganiserRole,
  ORGANISER,
  paginate,
  requireAdmin,
  requireUser,
  roleOf,
  stamp,
  upsertUser,
  userByEmail,
  userBySubject,
} from "./lib";
import { claimToken } from "./push";

/** Current user's profile ({ user: null } while signed out or not yet synced). */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { user: null };
    const user = await getCurrentUser(ctx);
    if (!user) return { user: null };
    return { user: { ...stamp(user), role: roleOf(identity, user) } };
  },
});

/** Called by the apps after sign-in: creates/refreshes the user row. */
export const store = mutation({
  args: {
    name: v.optional(v.string()),
    email: v.optional(v.string()), // older apps still send it; it proves nothing, so it is not used
    profile_photo: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { name, profile_photo }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("Unauthorized");
    const user = await upsertUser(ctx, identity, { name, profile_photo });
    // The role and the verified address, for tokens that don't carry them.
    if (process.env.CLERK_SECRET_KEY) {
      await ctx.scheduler.runAfter(0, internal.users.syncFromClerk, {
        user_id: identity.subject,
      });
    }
    return { user: { ...stamp(user), role: roleOf(identity, user) } };
  },
});

export const checkExists = query({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const found = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email.trim().toLowerCase()))
      .first();
    return { exists: !!found };
  },
});

export const update = mutation({
  args: {
    name: v.optional(v.string()),
    phone_number: v.optional(v.string()),
    profile_photo: v.optional(v.string()),
    preferences: v.optional(v.any()),
    push_token: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const patch: Record<string, unknown> = {};

    if (args.name !== undefined && args.name.trim()) patch.name = args.name.trim();
    if (args.profile_photo !== undefined) {
      // Photos live in Clerk; we only keep the URL (documents are capped at 1MB).
      if (args.profile_photo.startsWith("data:")) fail("profile_photo must be a URL");
      patch.profile_photo = args.profile_photo;
    }
    if (args.phone_number !== undefined) patch.phone_number = args.phone_number.trim() || null;
    if (args.preferences !== undefined) {
      if (
        typeof args.preferences !== "object" ||
        args.preferences === null ||
        Array.isArray(args.preferences)
      ) {
        fail("preferences must be an object");
      }
      patch.preferences = { ...(user.preferences ?? {}), ...args.preferences };
    }
    if (args.push_token) {
      await claimToken(ctx, user._id, args.push_token);
      patch.push_tokens = []; // the old list, see schema.ts
    }

    if (Object.keys(patch).length === 0) fail("No fields to update");
    await ctx.db.patch(user._id, patch);
    return { user: stamp((await ctx.db.get(user._id))!) };
  },
});

/**
 * Deletes the account of whoever asks, for good: the sign-in at Clerk first, then everything here that says who
 * they were. A sold ticket stays as a sale without a name, so the seat and the numbers of the event stay right.
 */
export const deleteMe = action({
  args: {},
  handler: async (ctx): Promise<null> => {
    const user_id: string = await ctx.runQuery(internal.users.mayLeave, {});
    const secret = process.env.CLERK_SECRET_KEY;
    if (!secret) fail("Accounts can't be deleted without CLERK_SECRET_KEY");
    const res = await fetch(atClerk(user_id), {
      method: "DELETE",
      headers: { Authorization: `Bearer ${secret}` },
    });
    // 404: gone at Clerk already, so only our side is left to do.
    if (!res.ok && res.status !== 404) {
      console.error("Clerk could not delete an account:", res.status);
      fail("The account could not be deleted");
    }
    await ctx.runMutation(internal.users.forget, { user_id });
    return null;
  },
});

/** "Hélène" is found with "helene". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Admin: paginated user list with name/email search. */
export const list = query({
  args: {
    page: v.optional(v.number()),
    limit: v.optional(v.number()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    let users = (await ctx.db.query("users").order("desc").collect()).filter((u) => !isGone(u));
    const term = plain(args.search?.trim() ?? "");
    if (term) users = users.filter((u) => plain(u.name).includes(term) || u.email.includes(term));
    const { items, ...meta } = paginate(users, args.page, args.limit);
    return { ...meta, users: items.map(stamp) };
  },
});

/**
 * Admin: makes someone an organiser. Someone with an account, by their `id` or their confirmed address, is one
 * at once. An address nobody has signed in with waits, and becomes one at the first sign-in.
 */
export const addOrganiser = action({
  args: { id: v.optional(v.id("users")), email: v.optional(v.string()) },
  handler: async (ctx, { id, email }): Promise<{ name: string | null; waiting: boolean }> => {
    const person: Doc<"users"> | null = await ctx.runQuery(internal.users.candidate, { id, email });
    if (!person) {
      await ctx.runMutation(internal.users.invite, { email: email! });
      return { name: null, waiting: true };
    }
    await giveRole(ctx, person.user_id, ORGANISER);
    return { name: person.name, waiting: false };
  },
});

/** Admin: takes the role away. Their events and venues stay, and the admin looks after them. */
export const removeOrganiser = action({
  args: { id: v.id("users") },
  handler: async (ctx, { id }): Promise<null> => {
    const person: Doc<"users"> | null = await ctx.runQuery(internal.users.candidate, { id });
    await giveRole(ctx, person!.user_id, null);
    return null;
  },
});

/** Admin: the addresses that wait for their first sign-in. */
export const invites = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("invites").order("desc").collect();
    return { invites: rows.map(({ _id, _creationTime, email }) => ({ _id, email, createdAt: _creationTime })) };
  },
});

export const cancelInvite = mutation({
  args: { id: v.id("invites") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    if (await ctx.db.get(id)) await ctx.db.delete(id);
    return null;
  },
});

/** For whoever opens the dashboard: asks Clerk now, and says which role they have. */
export const refresh = action({
  args: {},
  handler: async (ctx): Promise<{ role: string }> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("Unauthorized");
    await sync(ctx, identity.subject);
    const { user }: { user: { role: string } | null } = await ctx.runQuery(api.users.me, {});
    return { role: user?.role ?? "member" };
  },
});

// ── Internal ────────────────────────────────────────────────────────────────

/** Used by actions, which can't read the database directly. */
export const adminCheck = internalQuery({
  args: {},
  handler: async (ctx) => {
    const admin = await requireAdmin(ctx);
    return admin._id;
  },
});

/** The Clerk id of whoever asks to leave. Who runs events can't: their halls and events would belong to nobody. */
export const mayLeave = internalQuery({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("Unauthorized");
    const user = await getCurrentUser(ctx);
    if (isAdminRole(roleOf(identity, user))) fail("An admin's account can't be deleted in the app");
    if (user) {
      const venue = await ctx.db
        .query("venues")
        .withIndex("by_admin", (q) => q.eq("admin_id", user._id))
        .first();
      const event = await ctx.db
        .query("events")
        .withIndex("by_admin", (q) => q.eq("admin_id", user._id))
        .first();
      if (venue || event) fail("This account still owns events or venues");
    }
    return identity.subject;
  },
});

/** Forgets a person whose Clerk account is gone. Seats they were holding are free again. */
export const forget = internalMutation({
  args: { user_id: v.string() },
  handler: async (ctx, { user_id }) => {
    const notes = await ctx.db
      .query("notifications")
      .withIndex("by_user_read", (q) => q.eq("user_id", user_id))
      .collect();
    for (const note of notes) await ctx.db.delete(note._id);

    const user = await userBySubject(ctx, user_id);
    if (!user) return;
    const phones = await ctx.db
      .query("push_tokens")
      .withIndex("by_user", (q) => q.eq("user_id", user._id))
      .collect();
    for (const phone of phones) await ctx.db.delete(phone._id);
    const holds = await ctx.db
      .query("reservations")
      .withIndex("by_user_status", (q) => q.eq("user_id", user._id))
      .collect();
    for (const hold of holds) await ctx.db.delete(hold._id);

    const bought = await ctx.db
      .query("tickets")
      .withIndex("by_attendee", (q) => q.eq("attendee_id", user._id))
      .first();
    if (!bought) return await ctx.db.delete(user._id);
    // Replaced as a whole: nothing that is added to a user later can be left behind.
    await ctx.db.replace(user._id, {
      user_id: goneId(user),
      email: "",
      name: "Deleted account",
      is_verified: false,
      push_tokens: [],
    });
  },
});

/** Who an admin means, by id or by address. Null for an address that nobody has confirmed as theirs yet. */
export const candidate = internalQuery({
  args: { id: v.optional(v.id("users")), email: v.optional(v.string()) },
  handler: async (ctx, { id, email }) => {
    await requireAdmin(ctx);
    if (!id === !email) fail("Say who it is: with an id or an email, not both");
    if (!id) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail(email))) fail("This is not a complete email address");
      return await userByEmail(ctx, email!);
    }
    const user = await ctx.db.get(id);
    if (!user || isGone(user)) fail("This account no longer exists");
    return user;
  },
});

const inviteFor = (ctx: QueryCtx, email: string) =>
  ctx.db
    .query("invites")
    .withIndex("by_email", (q) => q.eq("email", cleanEmail(email)))
    .first();

export const invite = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const admin = await requireAdmin(ctx);
    if (await inviteFor(ctx, email)) return;
    await ctx.db.insert("invites", { email: cleanEmail(email), added_by: admin._id });
  },
});

export const isInvited = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => !!(await inviteFor(ctx, email)),
});

/** Keeps what Clerk says about someone: their role, and the address they have proven to be theirs. */
export const applyClerk = internalMutation({
  args: { user_id: v.string(), role: v.string(), email: v.optional(v.string()) },
  handler: async (ctx, { user_id, role, email }) => {
    const user = await userBySubject(ctx, user_id);
    if (!user) return;
    const news = { role, ...(email ? { email, is_verified: true } : {}) };
    const changed = (Object.keys(news) as (keyof typeof news)[]).some((k) => user[k] !== news[k]);
    if (changed) await ctx.db.patch(user._id, news);
    // Whoever has the role no longer waits for it.
    const waiting = email && role !== "member" ? await inviteFor(ctx, email) : null;
    if (waiting) await ctx.db.delete(waiting._id);
  },
});

type ClerkUser = {
  public_metadata?: { role?: unknown };
  primary_email_address_id?: string | null;
  email_addresses?: {
    id: string;
    email_address: string;
    verification?: { status?: string } | null;
  }[];
};

const atClerk = (user_id: string) => `https://api.clerk.com/v1/users/${encodeURIComponent(user_id)}`;

/** What Clerk itself knows about someone. Null when it does not answer. */
async function askClerk(user_id: string, secret: string) {
  const res = await fetch(atClerk(user_id), { headers: { Authorization: `Bearer ${secret}` } });
  if (!res.ok) {
    console.error("Clerk could not say who this is:", res.status);
    return null;
  }
  const { public_metadata, primary_email_address_id, email_addresses } = (await res.json()) as ClerkUser;
  const primary = email_addresses?.find((a) => a.id === primary_email_address_id);
  return {
    role: typeof public_metadata?.role === "string" && public_metadata.role ? public_metadata.role : "member",
    email: primary?.verification?.status === "verified" ? cleanEmail(primary.email_address) : "",
  };
}

/** Writes a role at Clerk, or takes it away with null. The rest of the metadata stays as it is. */
async function tellClerk(user_id: string, secret: string, role: string | null) {
  const res = await fetch(`${atClerk(user_id)}/metadata`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ public_metadata: { role } }),
  });
  if (!res.ok) console.error("Clerk could not change a role:", res.status);
  return res.ok;
}

/** Clerk first: its word replaces ours at every sign-in. An admin's role is never touched here. */
async function giveRole(ctx: ActionCtx, user_id: string, role: string | null) {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) fail("Roles can't be changed without CLERK_SECRET_KEY");
  const now = await askClerk(user_id, secret);
  if (!now) fail("The role could not be changed");
  if (isAdminRole(now.role)) fail("This person is an admin");
  if (!(await tellClerk(user_id, secret, role))) fail("The role could not be changed");
  await ctx.runMutation(internal.users.applyClerk, {
    user_id,
    role: role ?? "member",
    ...(now.email ? { email: now.email } : {}),
  });
}

/** Asks Clerk itself, so nothing here depends on what an app or a token claims. */
async function sync(ctx: ActionCtx, user_id: string) {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) return;
  const known = await askClerk(user_id, secret);
  if (!known) return;
  let { role } = known;
  // Someone an admin has been waiting for: this is their confirmed address.
  const claims =
    known.email !== "" &&
    !isAdminRole(role) &&
    !isOrganiserRole(role) &&
    (await ctx.runQuery(internal.users.isInvited, { email: known.email }));
  if (claims && (await tellClerk(user_id, secret, ORGANISER))) role = ORGANISER;
  await ctx.runMutation(internal.users.applyClerk, {
    user_id,
    role,
    ...(known.email ? { email: known.email } : {}),
  });
}

export const syncFromClerk = internalAction({
  args: { user_id: v.string() },
  handler: async (ctx, { user_id }): Promise<void> => await sync(ctx, user_id),
});

/**
 * Grant or revoke admin from the CLI / Convex dashboard, by address or by Clerk user id:
 *   npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
 *   npx convex run users:setRole '{"user_id":"user_2abc...","role":"admin"}'
 * (If CLERK_SECRET_KEY is set, Clerk's publicMetadata.role wins on next sign-in.)
 */
export const setRole = internalMutation({
  args: { email: v.optional(v.string()), user_id: v.optional(v.string()), role: v.string() },
  handler: async (ctx, { email, user_id, role }) => {
    if (!email === !user_id) fail("Say who it is: with an email or a user_id, not both");
    const user = user_id ? await userBySubject(ctx, user_id) : await userByEmail(ctx, email!);
    if (!user) fail(`Nobody with ${email ?? user_id} has signed in yet`);
    await ctx.db.patch(user._id, { role });
    return { email: user.email, user_id: user.user_id, role, isAdmin: isAdminRole(role) };
  },
});

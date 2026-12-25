import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import {
  cleanEmail,
  fail,
  getCurrentUser,
  goneId,
  isAdminRole,
  isGone,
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
    const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(user_id)}`, {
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
    const term = args.search?.trim().toLowerCase();
    if (term) {
      users = users.filter(
        (u) => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term),
      );
    }
    const { items, ...meta } = paginate(users, args.page, args.limit);
    return { ...meta, users: items.map(stamp) };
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
        .filter((q) => q.eq(q.field("admin_id"), user._id))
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

/** Keeps what Clerk says about someone: their role, and the address they have proven to be theirs. */
export const applyClerk = internalMutation({
  args: { user_id: v.string(), role: v.string(), email: v.optional(v.string()) },
  handler: async (ctx, { user_id, role, email }) => {
    const user = await userBySubject(ctx, user_id);
    if (!user) return;
    const news = { role, ...(email ? { email, is_verified: true } : {}) };
    const changed = (Object.keys(news) as (keyof typeof news)[]).some((k) => user[k] !== news[k]);
    if (changed) await ctx.db.patch(user._id, news);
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

/** Asks Clerk itself, so nothing here depends on what an app or a token claims. */
export const syncFromClerk = internalAction({
  args: { user_id: v.string() },
  handler: async (ctx, { user_id }) => {
    const secret = process.env.CLERK_SECRET_KEY;
    if (!secret) return;
    const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(user_id)}`, {
      headers: { Authorization: `Bearer ${secret}` },
    });
    if (!res.ok) {
      console.error("Clerk sync failed:", res.status);
      return;
    }
    const clerkUser = (await res.json()) as ClerkUser;
    const role = clerkUser.public_metadata?.role;
    const primary = clerkUser.email_addresses?.find(
      (a) => a.id === clerkUser.primary_email_address_id,
    );
    const email =
      primary?.verification?.status === "verified" ? cleanEmail(primary.email_address) : "";
    await ctx.runMutation(internal.users.applyClerk, {
      user_id,
      role: typeof role === "string" && role ? role : "member",
      ...(email ? { email } : {}),
    });
  },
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

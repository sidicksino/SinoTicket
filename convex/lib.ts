import { ConvexError } from "convex/values";
import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isOnSale, kindFor, OVER_MS, REFUSED, SOLD } from "./rules";

/** Throw an error whose message reaches the client unchanged. */
export function fail(message: string): never {
  throw new ConvexError(message);
}

export const iso = (ms: number) => new Date(ms).toISOString();

/** Adds the Mongo-style timestamps the UIs still read. */
export function stamp<T extends { _creationTime: number }>(doc: T) {
  return { ...doc, createdAt: iso(doc._creationTime), updatedAt: iso(doc._creationTime) };
}

export function randomHex(length: number) {
  let out = "";
  while (out.length < length) {
    out += Math.floor(Math.random() * 0x100000000)
      .toString(16)
      .padStart(8, "0");
  }
  return out.slice(0, length);
}

export const cleanEmail = (email?: string | null) => (email ?? "").trim().toLowerCase();

function claimedRole(identity: UserIdentity): string | undefined {
  const claims = identity as Record<string, any>;
  const role = claims.role ?? claims.public_metadata?.role;
  return typeof role === "string" && role ? role : undefined;
}

/** Role comes from a Clerk JWT claim when present, else the mirrored copy. */
export function roleOf(identity: UserIdentity, user: Doc<"users"> | null) {
  return claimedRole(identity) ?? user?.role ?? "member";
}

export const isAdminRole = (role: string) => role.toLowerCase() === "admin";

/** Runs their own events, and nothing else. This is how the role is written at Clerk. */
export const ORGANISER = "Organiser";
export const isOrganiserRole = (role: string) => role.toLowerCase() === "organiser";

export async function userBySubject(ctx: QueryCtx | MutationCtx, subject: string) {
  return await ctx.db
    .query("users")
    .withIndex("by_user_id", (q) => q.eq("user_id", subject))
    .unique();
}

const GONE = "deleted_";
/** Someone who deleted their account. Their row stays, without anything about them, while sold tickets point to it. */
export const isGone = (user: Doc<"users">) => user.user_id.startsWith(GONE);
export const goneId = (user: Doc<"users">) => `${GONE}${user._id}`;

/** For the command line: the one account with this address. Only an address that Clerk has confirmed counts. */
export async function userByEmail(ctx: QueryCtx | MutationCtx, address: string) {
  const found = (
    await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", cleanEmail(address)))
      .collect()
  ).filter((user) => user.is_verified);
  if (found.length > 1) fail(`Several accounts have the address ${address}`);
  return found[0] ?? null;
}

/** The signed-in user's row, or null (signed out / not synced yet). */
export async function getCurrentUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await userBySubject(ctx, identity.subject);
}

/**
 * Creates or refreshes the row of the signed-in Clerk user. A row belongs to one Clerk account and is
 * only ever found by its id. What an app says about itself is never enough to reach someone's row, so
 * `profile` is for show, and the e-mail address comes from Clerk alone: here from the token when it says
 * that the address is verified, else from Clerk's API (see users.syncFromClerk).
 */
export async function upsertUser(
  ctx: MutationCtx,
  identity: UserIdentity,
  profile: { name?: string; profile_photo?: string | null } = {},
): Promise<Doc<"users">> {
  const email = identity.emailVerified === true ? cleanEmail(identity.email) : "";
  const existing = await userBySubject(ctx, identity.subject);

  if (existing) {
    await ctx.db.patch(existing._id, {
      last_login: Date.now(),
      ...(email ? { email, is_verified: true } : {}),
    });
    return (await ctx.db.get(existing._id))!;
  }

  const id = await ctx.db.insert("users", {
    user_id: identity.subject,
    email,
    name: identity.name?.trim() || profile.name?.trim() || identity.givenName || "User",
    profile_photo: identity.pictureUrl ?? profile.profile_photo ?? null,
    phone_number: null,
    preferences: {},
    is_verified: !!email,
    push_tokens: [],
    last_login: Date.now(),
  });
  return (await ctx.db.get(id))!;
}

/** For mutations: the signed-in user, created on first use. */
export async function requireUser(ctx: MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) fail("Unauthorized");
  return (await userBySubject(ctx, identity.subject)) ?? (await upsertUser(ctx, identity));
}

export async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) fail("Unauthorized: Not authenticated");
  const user = await userBySubject(ctx, identity.subject);
  if (!user) fail("User not found in database");
  if (!isAdminRole(roleOf(identity, user))) fail("Forbidden: Admin access required");
  return user;
}

export type Staff = { user: Doc<"users">; isAdmin: boolean };

/** Whoever asks, if they are an admin or an organiser. */
export async function getStaff(ctx: QueryCtx | MutationCtx): Promise<Staff | null> {
  const identity = await ctx.auth.getUserIdentity();
  const user = identity && (await userBySubject(ctx, identity.subject));
  if (!user) return null;
  const role = roleOf(identity, user);
  const isAdmin = isAdminRole(role);
  return isAdmin || isOrganiserRole(role) ? { user, isAdmin } : null;
}

export async function requireStaff(ctx: QueryCtx | MutationCtx) {
  if (!(await ctx.auth.getUserIdentity())) fail("Unauthorized: Not authenticated");
  return (await getStaff(ctx)) ?? fail("Forbidden: Organiser access required");
}

/** An organiser reaches their own events; an admin reaches all of them. */
export async function requireEventOwner(ctx: QueryCtx | MutationCtx, eventId: Id<"events">) {
  const staff = await requireStaff(ctx);
  const event = await ctx.db.get(eventId);
  if (!event) fail("Event not found");
  if (!staff.isAdmin && event.admin_id !== staff.user._id) fail("Forbidden: This is not your event");
  return { staff, event };
}

/** Sections and seats belong to a venue: its own organiser may change them, and an admin. */
export async function requireVenueOwner(
  ctx: QueryCtx | MutationCtx,
  venueId: Id<"venues">,
  message = "Forbidden: You don't own this venue",
) {
  const staff = await requireStaff(ctx);
  const venue = await ctx.db.get(venueId);
  if (!venue) fail("Venue not found");
  if (!staff.isAdmin && venue.admin_id !== staff.user._id) fail(message);
  return { staff, venue };
}

/** Everybody may put on an event in every venue. So its owner can't take it, or seats that are on sale, away from someone else. */
export async function keepForOthers(
  ctx: QueryCtx | MutationCtx,
  { user, isAdmin }: Staff,
  venueId: Id<"venues">,
  sections?: Id<"sections">[],
) {
  if (isAdmin) return;
  const used = (await openEvents(ctx, venueId)).some(
    (event) =>
      event.admin_id !== user._id &&
      (!sections ||
        event.ticket_categories.some((k) => k.section_id !== undefined && sections.includes(k.section_id))),
  );
  if (used) fail(SOLD.others);
}

/** A seat as it is sold: its event, and the kind of ticket with its price. Refuses what is not on sale. */
export async function offer(
  ctx: QueryCtx | MutationCtx,
  wanted: { event_id: Id<"events">; seat_id: Id<"seats">; category_id?: string },
) {
  const event = await ctx.db.get(wanted.event_id);
  if (!event || !isOnSale(event)) fail(REFUSED.closed);
  const seat = await ctx.db.get(wanted.seat_id);
  if (!seat) fail(REFUSED.notOnSale);
  const section = await ctx.db.get(seat.section_id);
  if (!section || section.venue_id !== event.venue_id) {
    fail("Seat does not belong to the Event's venue");
  }
  const kind = kindFor(event.ticket_categories, section._id, wanted.category_id);
  if (!kind) fail(REFUSED.notOnSale);
  return { event, seat, kind };
}

/** The events at a venue that are still to come, or going on. */
export async function openEvents(ctx: QueryCtx | MutationCtx, venueId: Id<"venues">) {
  const events = await ctx.db
    .query("events")
    .withIndex("by_venue", (q) => q.eq("venue_id", venueId))
    .collect();
  return events.filter((e) => e.date + OVER_MS > Date.now());
}

/** Refuses when people have a ticket for a seat in one of these sections, and still need it. */
export async function keepSoldSeats(
  ctx: QueryCtx | MutationCtx,
  venueId: Id<"venues">,
  sections: Id<"sections">[],
) {
  const sold = (await openEvents(ctx, venueId)).some((event) =>
    event.ticket_categories.some(
      (k) => k.sold > 0 && k.section_id !== undefined && sections.includes(k.section_id),
    ),
  );
  if (sold) fail(SOLD.seats);
}

/** Every ticket sold for one organiser's events, newest first. */
export async function ticketsOf(ctx: QueryCtx, organiser: Id<"users">) {
  const events = await ctx.db
    .query("events")
    .withIndex("by_admin", (q) => q.eq("admin_id", organiser))
    .collect();
  const sold = await Promise.all(
    events.map((event) =>
      ctx.db
        .query("tickets")
        .withIndex("by_event_seat", (q) => q.eq("event_id", event._id))
        .collect(),
    ),
  );
  return sold.flat().sort((a, b) => b._creationTime - a._creationTime);
}

export function paginate<T>(items: T[], page?: number, limit?: number, defaultLimit = 20) {
  const p = Math.max(1, Math.floor(page ?? 1));
  const l = Math.max(1, Math.floor(limit ?? defaultLimit));
  return { page: p, limit: l, total: items.length, items: items.slice((p - 1) * l, p * l) };
}

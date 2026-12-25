import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { fail, getStaff, iso, paginate, randomHex, requireEventOwner, requireStaff, stamp, type Staff } from "./lib";
import { OVER_MS, SOLD } from "./rules";
import { eventCategory, eventStatus } from "./schema";

const lineup = v.array(v.object({ name: v.string(), time: v.string() }));

const ticketCategoryInput = v.object({
  category_id: v.optional(v.union(v.string(), v.null())),
  name: v.string(),
  price: v.number(),
  section_id: v.optional(v.union(v.id("sections"), v.null())),
  quantity: v.number(),
  sold: v.optional(v.number()), // ignored: sold counts are server-owned
});

type CategoryInput = typeof ticketCategoryInput.type;

function parseDate(date: string) {
  const ms = Date.parse(date);
  if (Number.isNaN(ms)) fail("Invalid datetime format");
  return ms;
}

/**
 * The kinds of ticket as they are saved. What has been sold stays true: a kind with sales cannot
 * disappear, have fewer tickets than people have bought, or move to other seats while its own section
 * is still `standing`.
 */
function buildCategories(
  input: CategoryInput[],
  existing: Doc<"events">["ticket_categories"] = [],
  standing: Set<Id<"sections">> = new Set(),
) {
  const named = new Set(input.map((cat) => cat.category_id));
  const kept = new Set<string>();
  const categories = input.map((cat) => {
    if (!(cat.price >= 0)) fail("Invalid ticket data");
    if (!Number.isInteger(cat.quantity) || cat.quantity <= 0) fail("Invalid ticket data");
    // Known by its id, even under a new name. By its name only when nobody asked for it by id.
    const previous = existing.find((e) =>
      cat.category_id
        ? e.category_id === cat.category_id
        : e.name === cat.name && !named.has(e.category_id),
    );
    if (previous) {
      if (kept.has(previous.category_id)) fail("Invalid ticket data");
      kept.add(previous.category_id);
      if (cat.quantity < previous.sold) fail(SOLD.fewer);
      const from = previous.section_id;
      const moves = from && from !== cat.section_id && standing.has(from);
      if (moves && previous.sold > 0) fail(SOLD.place);
    }
    return {
      category_id: previous?.category_id ?? randomHex(24),
      name: cat.name,
      price: cat.price,
      quantity: cat.quantity,
      sold: previous?.sold ?? 0, // clients can never set this
      ...(cat.section_id ? { section_id: cat.section_id } : {}),
    };
  });
  if (existing.some((e) => e.sold > 0 && !kept.has(e.category_id))) fail(SOLD.kind);
  return categories;
}

/** Event as the UIs expect it: ISO date, live status, venue embedded. Everybody can read it, so no name or e-mail of its organiser. */
async function shape(ctx: QueryCtx, event: Doc<"events">) {
  const venue = event.venue_id ? await ctx.db.get(event.venue_id) : null;
  return {
    ...stamp(event),
    date: iso(event.date),
    status: event.date < Date.now() ? ("Ended" as const) : event.status,
    venue_id: venue
      ? { _id: venue._id, name: venue.name, location: venue.location, capacity: venue.capacity }
      : null,
  };
}

/**
 * Events sorted by date. Shows only upcoming events unless `all` is true or a
 * status filter is given (same rule as the old REST endpoint).
 */
export const list = query({
  args: {
    page: v.optional(v.number()),
    limit: v.optional(v.number()),
    search: v.optional(v.string()),
    category: v.optional(v.string()),
    status: v.optional(eventStatus),
    venue_id: v.optional(v.string()),
    upcoming: v.optional(v.boolean()),
    all: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const upcomingOnly = args.upcoming === true || (!args.status && args.all !== true);
    let events = upcomingOnly
      ? await ctx.db
          .query("events")
          .withIndex("by_date", (q) => q.gte("date", now))
          .collect()
      : await ctx.db.query("events").withIndex("by_date").collect();

    const liveStatus = (e: Doc<"events">) => (e.date < now ? "Ended" : e.status);
    if (args.venue_id) events = events.filter((e) => e.venue_id === args.venue_id);
    if (args.status) events = events.filter((e) => liveStatus(e) === args.status);
    if (args.category && args.category !== "All")
      events = events.filter((e) => e.category === args.category);
    const term = args.search?.trim().toLowerCase();
    if (term) {
      events = events.filter(
        (e) =>
          e.title.toLowerCase().includes(term) || e.description.toLowerCase().includes(term),
      );
    }

    const { items, ...meta } = paginate(events, args.page, args.limit, 10);
    return { ...meta, events: await Promise.all(items.map((e) => shape(ctx, e))) };
  },
});

/** The events someone is responsible for, from a date on: their own, or all of them for an admin. */
const eventsOf = (ctx: QueryCtx, { user, isAdmin }: Staff, from = 0) =>
  isAdmin
    ? ctx.db.query("events").withIndex("by_date", (q) => q.gt("date", from)).collect()
    : ctx.db
        .query("events")
        .withIndex("by_admin", (q) => q.eq("admin_id", user._id).gt("date", from))
        .collect();

/** For the dashboard: what this person may change, by date, and whose it is. */
export const managed = query({
  args: {},
  handler: async (ctx) => {
    const events = await eventsOf(ctx, await requireStaff(ctx));
    return {
      events: await Promise.all(
        events.map(async (event) => {
          const owner = await ctx.db.get(event.admin_id);
          return { ...(await shape(ctx, event)), owner: owner && { _id: owner._id, name: owner.name } };
        }),
      ),
    };
  },
});

/**
 * What a scanner can be set to: the events of whoever holds it that are coming, and those of the last
 * days. A festival goes on after its first day, and people still arrive.
 */
export const door = query({
  args: {},
  handler: async (ctx) => {
    const staff = await getStaff(ctx);
    const events = staff ? await eventsOf(ctx, staff, Date.now() - OVER_MS) : [];
    return { events: await Promise.all(events.map((e) => shape(ctx, e))) };
  },
});

export const get = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const eventId = ctx.db.normalizeId("events", id);
    const event = eventId ? await ctx.db.get(eventId) : null;
    return { event: event ? await shape(ctx, event) : null };
  },
});

export const add = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    date: v.string(),
    imageUrl: v.optional(v.union(v.string(), v.null())),
    venue_id: v.id("venues"),
    status: v.optional(eventStatus),
    category: v.optional(eventCategory),
    artist_lineup: v.optional(lineup),
    ticket_categories: v.optional(v.array(ticketCategoryInput)),
  },
  handler: async (ctx, args) => {
    const { user } = await requireStaff(ctx);
    if (args.title.trim().length < 3) fail("Title must be at least 3 characters long");
    if (args.description.trim().length < 10)
      fail("Description must be at least 10 characters long");
    if (!(await ctx.db.get(args.venue_id))) fail("Venue not found");

    const id = await ctx.db.insert("events", {
      title: args.title,
      description: args.description,
      date: parseDate(args.date),
      imageUrl: args.imageUrl ?? null,
      venue_id: args.venue_id,
      admin_id: user._id,
      status: args.status ?? "Upcoming",
      category: args.category ?? "Music",
      artist_lineup: args.artist_lineup ?? [],
      ticket_categories: buildCategories(args.ticket_categories ?? []),
    });
    return { event: await shape(ctx, (await ctx.db.get(id))!) };
  },
});

export const update = mutation({
  args: {
    id: v.id("events"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    date: v.optional(v.string()),
    imageUrl: v.optional(v.union(v.string(), v.null())),
    venue_id: v.optional(v.id("venues")),
    status: v.optional(eventStatus),
    category: v.optional(eventCategory),
    artist_lineup: v.optional(lineup),
    ticket_categories: v.optional(v.array(ticketCategoryInput)),
  },
  handler: async (ctx, { id, date, ticket_categories, ...rest }) => {
    const { event } = await requireEventOwner(ctx, id);
    if (rest.title !== undefined && rest.title.trim().length < 3)
      fail("Title must be at least 3 characters long");
    if (rest.description !== undefined && rest.description.trim().length < 10)
      fail("Description must be at least 10 characters long");
    if (rest.venue_id && !(await ctx.db.get(rest.venue_id))) fail("Venue not found");
    // The seats people bought are at this venue. Only what no longer exists can be replaced.
    const placed = !!event.venue_id && !!(await ctx.db.get(event.venue_id));
    const moves = rest.venue_id !== undefined && rest.venue_id !== event.venue_id;
    if (placed && moves && event.ticket_categories.some((k) => k.sold > 0)) {
      fail(SOLD.place);
    }
    const standing = new Set<Id<"sections">>();
    for (const { section_id } of placed ? event.ticket_categories : []) {
      if (section_id && (await ctx.db.get(section_id))) standing.add(section_id);
    }

    await ctx.db.patch(id, {
      ...rest,
      ...(date !== undefined ? { date: parseDate(date) } : {}),
      ...(ticket_categories !== undefined
        ? { ticket_categories: buildCategories(ticket_categories, event.ticket_categories, standing) }
        : {}),
    });
    return { event: await shape(ctx, (await ctx.db.get(id))!) };
  },
});

export const remove = mutation({
  args: { id: v.id("events") },
  handler: async (ctx, { id }) => {
    await requireEventOwner(ctx, id);
    const ticket = await ctx.db
      .query("tickets")
      .withIndex("by_event_seat", (q) => q.eq("event_id", id))
      .first();
    if (ticket) fail(SOLD.event);

    // Nobody can pay for it any more, so nobody goes on holding a seat.
    const holds = await ctx.db
      .query("reservations")
      .withIndex("by_event_seat", (q) => q.eq("event_id", id))
      .collect();
    for (const hold of holds) {
      if (hold.status === "Active") await ctx.db.patch(hold._id, { status: "Expired" });
    }
    await ctx.db.delete(id);
    return { message: "Event deleted successfully" };
  },
});

/** Hourly cron: persist the "Ended" status for events whose date has passed. */
export const markEnded = internalMutation({
  args: {},
  handler: async (ctx) => {
    const past = await ctx.db
      .query("events")
      .withIndex("by_date", (q) => q.lt("date", Date.now()))
      .collect();
    for (const event of past) {
      if (event.status !== "Ended") await ctx.db.patch(event._id, { status: "Ended" });
    }
  },
});

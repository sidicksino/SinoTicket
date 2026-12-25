import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import { fail, getCurrentUser, iso, offer, requireUser, stamp } from "./lib";
import { HOLD_MS, MOST_SEATS, REFUSED } from "./rules";

/** Is there a ticket of this kind that nobody has bought, and nobody is holding? */
async function anyLeft(
  ctx: MutationCtx,
  event: Doc<"events">,
  kind: Doc<"events">["ticket_categories"][number],
  now: number,
) {
  const unsold = kind.quantity - kind.sold;
  if (unsold <= 0) return false;
  const held = await ctx.db
    .query("reservations")
    .withIndex("by_event_category", (q) =>
      q
        .eq("event_id", event._id)
        .eq("category_id", kind.category_id)
        .eq("status", "Active")
        .gt("expires_at", now),
    )
    .take(unsold);
  return held.length < unsold;
}

/**
 * Hold a seat for 15 minutes. Convex mutations are serializable transactions,
 * so two people can never end up holding (or buying) the same seat, or the last ticket.
 */
export const reserve = mutation({
  args: {
    event_id: v.id("events"),
    seat_id: v.id("seats"),
    category_id: v.optional(v.string()), // older apps don't send the kind of ticket, see kindFor
  },
  handler: async (ctx, { event_id, seat_id, category_id }) => {
    const user = await requireUser(ctx);
    const { event, seat, kind } = await offer(ctx, { event_id, seat_id, category_id });

    const now = Date.now();
    const ticket = await ctx.db
      .query("tickets")
      .withIndex("by_event_seat", (q) => q.eq("event_id", event_id).eq("seat_id", seat_id))
      .first();
    const hold = (
      await ctx.db
        .query("reservations")
        .withIndex("by_event_seat", (q) => q.eq("event_id", event_id).eq("seat_id", seat_id))
        .collect()
    ).find((r) => r.status === "Active" && r.expires_at > now);

    if (ticket || (hold && hold.user_id !== user._id)) fail(REFUSED.taken);
    // Kept out of the sale by the hall. Whoever held it before that may still pay for it.
    if (!hold && seat.status !== "available") fail(REFUSED.taken);

    if (!hold) {
      const mine = await ctx.db
        .query("reservations")
        .withIndex("by_user_status", (q) => q.eq("user_id", user._id).eq("status", "Active"))
        .collect();
      if (mine.filter((r) => r.event_id === event_id && r.expires_at > now).length >= MOST_SEATS) {
        fail(REFUSED.tooMany);
      }
    }
    // A seat that is held already has its ticket set aside.
    if (hold?.category_id !== kind.category_id && !(await anyLeft(ctx, event, kind, now))) {
      fail(REFUSED.soldOut);
    }

    // The sale ends when the event starts, so no seat is held for longer than that.
    const expires_at = Math.min(now + HOLD_MS, event.date);
    let reservationId = hold?._id;
    if (reservationId) {
      await ctx.db.patch(reservationId, { expires_at, category_id: kind.category_id });
    } else {
      reservationId = await ctx.db.insert("reservations", {
        user_id: user._id,
        event_id,
        seat_id,
        category_id: kind.category_id,
        expires_at,
        status: "Active",
      });
    }
    // Release the seat automatically when the hold runs out.
    await ctx.scheduler.runAt(expires_at, internal.reservations.expire, { id: reservationId });

    const reservation = (await ctx.db.get(reservationId))!;
    return {
      message: "Seat held",
      reservation: { ...stamp(reservation), expires_at: iso(reservation.expires_at) },
    };
  },
});

export const cancel = mutation({
  args: { reservation_ids: v.array(v.id("reservations")) },
  handler: async (ctx, { reservation_ids }) => {
    if (reservation_ids.length === 0) fail("No reservation_ids provided");
    const user = await requireUser(ctx);
    let released = 0;
    for (const id of reservation_ids) {
      const reservation = await ctx.db.get(id);
      if (!reservation || reservation.user_id !== user._id) continue;
      if (reservation.status === "Active") await ctx.db.patch(id, { status: "Expired" });
      released++;
    }
    if (released === 0) fail("No reservations found to cancel");
    return { message: "Reservations released successfully" };
  },
});

/** The signed-in user's live holds (their "cart"). */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return { count: 0, reservations: [] };
    const now = Date.now();
    const active = (
      await ctx.db
        .query("reservations")
        .withIndex("by_user_status", (q) => q.eq("user_id", user._id).eq("status", "Active"))
        .order("desc")
        .collect()
    ).filter((r) => r.expires_at > now);

    const reservations = await Promise.all(
      active.map(async (r) => {
        const event = await ctx.db.get(r.event_id);
        const seat = await ctx.db.get(r.seat_id);
        return {
          ...stamp(r),
          expires_at: iso(r.expires_at),
          event_id: event
            ? {
                _id: event._id,
                title: event.title,
                category: event.category,
                date: iso(event.date),
                venue_id: event.venue_id,
              }
            : null,
          seat_id: seat
            ? { _id: seat._id, number: seat.number, section_id: seat.section_id, status: seat.status }
            : null,
        };
      }),
    );
    return { count: reservations.length, reservations };
  },
});

export const expire = internalMutation({
  args: { id: v.id("reservations") },
  handler: async (ctx, { id }) => {
    const reservation = await ctx.db.get(id);
    // A re-reserve extends expires_at; only expire if the hold really ran out.
    if (reservation?.status === "Active" && reservation.expires_at <= Date.now()) {
      await ctx.db.patch(id, { status: "Expired" });
    }
  },
});

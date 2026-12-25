import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import {
  fail,
  getCurrentUser,
  isGone,
  iso,
  offer,
  paginate,
  randomHex,
  requireEventOwner,
  requireStaff,
  requireUser,
  stamp,
  ticketsOf,
} from "./lib";
import { tokensOf } from "./push";
import { REFUSED } from "./rules";
import { paymentMethod } from "./schema";

/** Turn an active reservation into a ticket (payment is simulated for now). */
export const checkout = mutation({
  args: { reservation_id: v.id("reservations"), payment_method: paymentMethod },
  handler: async (ctx, { reservation_id, payment_method }) => {
    const user = await requireUser(ctx);

    const reservation = await ctx.db.get(reservation_id);
    if (!reservation) fail("Reservation not found");
    if (reservation.user_id !== user._id) fail("Not your reservation");
    if (reservation.status === "Completed") fail("Reservation is already Completed");

    // The sale may have ended, or the event may have changed, since the seat was held.
    const { event, seat, kind } = await offer(ctx, reservation);
    if (reservation.status !== "Active" || reservation.expires_at <= Date.now()) {
      fail(REFUSED.expired);
    }

    const duplicate = await ctx.db
      .query("tickets")
      .withIndex("by_event_seat", (q) =>
        q.eq("event_id", reservation.event_id).eq("seat_id", seat._id),
      )
      .first();
    if (duplicate) fail("Ticket already exists for this seat");
    if (kind.sold >= kind.quantity) fail(REFUSED.soldOut);

    const paymentId = await ctx.db.insert("payments", {
      user_id: user._id,
      event_id: reservation.event_id,
      amount: kind.price,
      currency: "XAF",
      status: "Success",
      payment_method,
      transaction_id: `TXN_${randomHex(8).toUpperCase()}`,
    });

    const ticketId = await ctx.db.insert("tickets", {
      event_id: event._id,
      category_id: kind.category_id,
      attendee_id: user._id,
      seat_id: seat._id,
      qr_code: `SINO_TK_${randomHex(64)}`,
      status: "Active",
    });

    await ctx.db.patch(reservation_id, { status: "Completed" });
    await ctx.db.patch(event._id, {
      ticket_categories: event.ticket_categories.map((k) =>
        k === kind ? { ...k, sold: k.sold + 1 } : k,
      ),
    });

    await ctx.db.insert("notifications", {
      user_id: user.user_id,
      title: "Booking Confirmed!",
      message: `Your ticket for "${event.title}" is ready. Tap to open your Digital Wallet.`,
      type: "BOOKING",
      is_read: false,
      link: "/(root)/(tabs)/ticket",
    });
    const tokens = await tokensOf(ctx, user._id);
    if (tokens.length > 0) {
      await ctx.scheduler.runAfter(0, internal.push.send, {
        tokens,
        title: "Booking Confirmed!",
        body: `Your ticket for "${event.title}" is ready.`,
        data: { ticketId, screen: "ticket" },
      });
    }

    return {
      message: "Checkout successful! Ticket generated.",
      ticket: stamp((await ctx.db.get(ticketId))!),
      payment: stamp((await ctx.db.get(paymentId))!),
    };
  },
});

/** The signed-in user's tickets, newest first, with event/venue/seat embedded. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return { count: 0, tickets: [] };
    const rows = await ctx.db
      .query("tickets")
      .withIndex("by_attendee", (q) => q.eq("attendee_id", user._id))
      .order("desc")
      .collect();

    const tickets = await Promise.all(
      rows.map(async (ticket) => {
        const event = await ctx.db.get(ticket.event_id);
        const venue = event?.venue_id ? await ctx.db.get(event.venue_id) : null;
        const seat = await ctx.db.get(ticket.seat_id);
        const section = seat ? await ctx.db.get(seat.section_id) : null;
        return {
          ...stamp(ticket),
          event_id: event
            ? {
                _id: event._id,
                title: event.title,
                category: event.category,
                date: iso(event.date),
                imageUrl: event.imageUrl ?? null,
                ticket_categories: event.ticket_categories,
                venue_id: venue ? { _id: venue._id, name: venue.name } : null,
              }
            : null,
          seat_id: seat
            ? {
                _id: seat._id,
                number: seat.number,
                section_id: section
                  ? { _id: section._id, name: section.name, venue_id: section.venue_id }
                  : null,
              }
            : null,
        };
      }),
    );
    return { count: tickets.length, tickets };
  },
});

/**
 * Door scanner (the organiser of the event, or an admin): checks a QR code for the event at this door and marks the ticket used.
 * A ticket for another event stays unused, because its owner still needs it there.
 */
export const verify = mutation({
  args: { qr: v.string(), event_id: v.id("events") },
  handler: async (ctx, { qr, event_id }) => {
    await requireEventOwner(ctx, event_id);
    const ticket = await ctx.db
      .query("tickets")
      .withIndex("by_qr", (q) => q.eq("qr_code", qr.trim()))
      .unique();
    if (!ticket) return { valid: false, message: "Invalid ticket" };

    const event = await ctx.db.get(ticket.event_id);
    const seat = await ctx.db.get(ticket.seat_id);
    const details = {
      _id: ticket._id,
      kind: event?.ticket_categories.find((k) => k.category_id === ticket.category_id)?.name ?? null,
      event_id: event
        ? { _id: event._id, title: event.title, category: event.category, date: iso(event.date) }
        : null,
      seat_id: seat ? { _id: seat._id, number: seat.number } : null,
    };
    if (ticket.event_id !== event_id) {
      return { valid: false, message: "Another event", ticket: details };
    }
    if (ticket.status === "Used") return { valid: false, message: "Already used", ticket: details };
    if (ticket.status === "Refunded") {
      return { valid: false, message: "Ticket was refunded", ticket: details };
    }

    await ctx.db.patch(ticket._id, { status: "Used" });
    return { valid: true, message: "Valid ticket ✅", ticket: details };
  },
});

/** The tickets sold for someone's own events, or every ticket for an admin. Newest first, paginated. */
export const listAll = query({
  args: {
    page: v.optional(v.number()),
    limit: v.optional(v.number()),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user, isAdmin } = await requireStaff(ctx);
    const status = args.status;
    const known = status === "Active" || status === "Used" || status === "Refunded";
    const rows = !isAdmin
      ? (await ticketsOf(ctx, user._id)).filter((ticket) => !known || ticket.status === status)
      : known
        ? await ctx.db
            .query("tickets")
            .withIndex("by_status", (q) => q.eq("status", status))
            .order("desc")
            .collect()
        : await ctx.db.query("tickets").order("desc").collect();

    const { items, ...meta } = paginate(rows, args.page, args.limit);
    const tickets = await Promise.all(
      items.map(async (ticket) => {
        const event = await ctx.db.get(ticket.event_id);
        const attendee = await ctx.db.get(ticket.attendee_id);
        const seat = await ctx.db.get(ticket.seat_id);
        const section = seat ? await ctx.db.get(seat.section_id) : null;
        return {
          ...stamp(ticket),
          event_id: event
            ? {
                _id: event._id,
                title: event.title,
                date: iso(event.date),
                imageUrl: event.imageUrl ?? null,
                venue_id: event.venue_id,
              }
            : null,
          attendee_id: attendee && !isGone(attendee)
            ? {
                _id: attendee._id,
                name: attendee.name,
                email: attendee.email,
                profile_photo: attendee.profile_photo ?? null,
              }
            : null,
          seat_id: seat
            ? {
                _id: seat._id,
                number: seat.number,
                section_id: section ? { _id: section._id, name: section.name } : null,
              }
            : null,
        };
      }),
    );
    return { ...meta, tickets };
  },
});

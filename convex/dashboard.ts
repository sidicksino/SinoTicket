import { query, type QueryCtx } from "./_generated/server";
import { isGone, iso, requireStaff, ticketsOf, type Staff } from "./lib";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** What the numbers are made of: everything for an admin, their own events for an organiser. */
async function countedFor(ctx: QueryCtx, { user, isAdmin }: Staff) {
  if (isAdmin) {
    return {
      people: (await ctx.db.query("users").collect()).filter((u) => !isGone(u)).length,
      events: await ctx.db.query("events").order("desc").collect(),
      valid: (
        await ctx.db
          .query("tickets")
          .withIndex("by_status", (q) => q.eq("status", "Active"))
          .collect()
      ).length,
      payments: await ctx.db
        .query("payments")
        .withIndex("by_status", (q) => q.eq("status", "Success"))
        .collect(),
    };
  }
  const events = await ctx.db
    .query("events")
    .withIndex("by_admin", (q) => q.eq("admin_id", user._id))
    .collect();
  const tickets = await ticketsOf(ctx, user._id);
  const payments = await Promise.all(
    events.map((event) =>
      ctx.db
        .query("payments")
        .withIndex("by_event", (q) => q.eq("event_id", event._id))
        .collect(),
    ),
  );
  return {
    people: new Set(tickets.map((ticket) => ticket.attendee_id)).size, // those who bought a ticket
    events: events.sort((a, b) => b._creationTime - a._creationTime),
    valid: tickets.filter((ticket) => ticket.status === "Active").length,
    payments: payments.flat().filter((payment) => payment.status === "Success"),
  };
}

/** The numbers on the dashboard. Revenue chart is built from real successful payments. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    const { people, events, valid, payments } = await countedFor(ctx, await requireStaff(ctx));
    const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);

    const latestEvents = await Promise.all(
      events.slice(0, 3).map(async (event) => {
        const venue = event.venue_id ? await ctx.db.get(event.venue_id) : null;
        const quantity = event.ticket_categories.reduce((n, c) => n + c.quantity, 0);
        const sold = event.ticket_categories.reduce((n, c) => n + c.sold, 0);
        return {
          _id: event._id,
          title: event.title,
          date: iso(event.date),
          venue_name: venue?.name ?? "Unknown Venue",
          image: event.imageUrl ?? null,
          soldPercentage: quantity > 0 ? Math.round((sold / quantity) * 100) : 0,
        };
      }),
    );

    // Trailing six months of sales (revenue) and tickets sold.
    const now = new Date();
    const chartData = [];
    for (let i = 5; i >= 0; i--) {
      const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1);
      const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 1);
      const inMonth = payments.filter((p) => p._creationTime >= start && p._creationTime < end);
      chartData.push({
        name: MONTHS[new Date(start).getUTCMonth()],
        sales: inMonth.reduce((sum, p) => sum + p.amount, 0),
        visitors: inMonth.length,
      });
    }

    return {
      stats: {
        totalRevenue,
        totalTickets: valid,
        totalUsers: people,
        totalEvents: events.length,
        latestEvents,
        chartData,
      },
    };
  },
});

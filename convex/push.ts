import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  mutation,
  type MutationCtx,
} from "./_generated/server";
import { fail, getCurrentUser } from "./lib";

const rowOf = (ctx: MutationCtx, token: string) =>
  ctx.db
    .query("push_tokens")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();

/** The phones a person is signed in on. */
export async function tokensOf(ctx: MutationCtx, user_id: Id<"users">) {
  const rows = await ctx.db
    .query("push_tokens")
    .withIndex("by_user", (q) => q.eq("user_id", user_id))
    .collect();
  return rows.map((row) => row.token);
}

/**
 * A phone gets the messages of one person: whoever signed in on it last. Anyone who had it before loses it here.
 * The row is always a new one, so its age says when the phone last registered (see `drop`).
 */
export async function claimToken(ctx: MutationCtx, user_id: Id<"users">, token: string) {
  const before = await rowOf(ctx, token);
  if (before) await ctx.db.delete(before._id);
  await ctx.db.insert("push_tokens", { token, user_id });
}

/** Called by the app just before signing out: this phone stops getting the person's messages. */
export const unregister = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const user = await getCurrentUser(ctx);
    if (!user) fail("Unauthorized");
    const row = await rowOf(ctx, token);
    if (row?.user_id === user._id) await ctx.db.delete(row._id);
    return null;
  },
});

// ── Sending ─────────────────────────────────────────────────────────────────

/** Expo asks to wait this long before asking what became of a message. */
const RECEIPTS_AFTER_MS = 15 * 60 * 1000;

/** What Expo says about one message: a "ticket" at once, a "receipt" later. */
type Answer = { status: "ok" | "error"; id?: string; message?: string; details?: { error?: string } };

const isGone = (answer?: Answer) => answer?.details?.error === "DeviceNotRegistered";

async function askExpo(path: "send" | "getReceipts", body: unknown) {
  const res = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return (await res.json()).data;
  console.error("[PushNotification] Expo responded", res.status);
}

/** Sends Expo push notifications (https://docs.expo.dev/push-notifications/sending-notifications/). */
export const send = internalAction({
  args: {
    tokens: v.array(v.string()),
    title: v.string(),
    body: v.string(),
    data: v.optional(v.any()),
  },
  handler: async (ctx, { tokens, title, body, data }) => {
    const sent_at = Date.now();
    const messages = tokens
      .filter((t) => /^Expo(nent)?PushToken\[.+\]$/.test(t))
      .map((to) => ({ to, sound: "default", title, body, data: data ?? {} }));

    for (let i = 0; i < messages.length; i += 100) {
      const batch = messages.slice(i, i + 100);
      // One answer per message, in the same order.
      const answers: Answer[] = (await askExpo("send", batch)) ?? [];
      const gone: string[] = [];
      const sent: { id: string; token: string }[] = [];
      answers.forEach((answer, n) => {
        const token = batch[n].to;
        if (answer.id) sent.push({ id: answer.id, token });
        else if (isGone(answer)) gone.push(token);
        else console.error("[PushNotification]", answer.message);
      });
      if (gone.length > 0) await ctx.runMutation(internal.push.drop, { tokens: gone, sent_at });
      if (sent.length > 0) {
        await ctx.scheduler.runAfter(RECEIPTS_AFTER_MS, internal.push.checkReceipts, { sent, sent_at });
      }
    }
  },
});

/** Apple and Google often report a phone as gone only after `send` has finished. Expo passes that on in its receipts. */
export const checkReceipts = internalAction({
  args: { sent: v.array(v.object({ id: v.string(), token: v.string() })), sent_at: v.number() },
  handler: async (ctx, { sent, sent_at }) => {
    const receipts: Record<string, Answer> = (await askExpo("getReceipts", { ids: sent.map(({ id }) => id) })) ?? {};
    const gone: string[] = [];
    for (const { id, token } of sent) {
      const receipt = receipts[id];
      if (isGone(receipt)) gone.push(token);
      else if (receipt?.status === "error") console.error("[PushNotification]", receipt.message);
    }
    if (gone.length > 0) await ctx.runMutation(internal.push.drop, { tokens: gone, sent_at });
  },
});

/** Forgets phones that can't be reached any more. One that has registered again since the message was sent is back, and stays. */
export const drop = internalMutation({
  args: { tokens: v.array(v.string()), sent_at: v.number() },
  handler: async (ctx, { tokens, sent_at }) => {
    for (const token of tokens) {
      const row = await rowOf(ctx, token);
      if (row && row._creationTime < sent_at) await ctx.db.delete(row._id);
    }
  },
});

import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  canMintUploadTicket,
  isUploadTicketKind,
  isUploadTicketUsable,
  UPLOAD_TICKET_TTL_MS,
} from "./uploadAccess";
import { mutation } from "./_generated/server";

/**
 * Public storefront upload gate (see src/convex/uploadAccess.ts for the
 * policy). Callers — including guests — first request a short-lived,
 * single-use ticket (rate capped per kind), then exchange it ONCE for a
 * storage upload URL. This replaces the former public `generateUploadUrl`
 * mutations in installments.ts / repairs.ts, which let anyone mint unlimited
 * upload URLs with a single call.
 */

/** Public: mint a ticket for a storefront upload (installment / repair). */
export const requestUploadTicket = mutation({
  args: { kind: v.string() },
  handler: async (ctx, { kind }) => {
    if (!isUploadTicketKind(kind)) {
      throw new ConvexError("نوع الرفع غير معروف");
    }

    const now = Date.now();

    // Lazy housekeeping: drop expired tickets (used ones included) so the
    // table and the active count never grow unbounded.
    const expired = await ctx.db
      .query("uploadTickets")
      .withIndex("by_kind", (q) => q.eq("kind", kind))
      .filter((q) => q.lt(q.field("expiresAt"), now))
      .collect();
    for (const ticket of expired) {
      await ctx.db.delete(ticket._id);
    }

    // Rate cap: no more than N outstanding tickets per kind at a time. This
    // is the server-side anti-abuse control for unauthenticated callers.
    const active = await ctx.db
      .query("uploadTickets")
      .withIndex("by_kind", (q) => q.eq("kind", kind))
      .filter((q) => q.gte(q.field("expiresAt"), now))
      .collect();
    if (!canMintUploadTicket(active.length)) {
      throw new ConvexError(
        "وصل عدد طلبات الرفع إلى الحد الأقصى حالياً — حاول بعد لحظات",
      );
    }

    const userId = await getAuthUserId(ctx);
    const token = crypto.randomUUID();
    await ctx.db.insert("uploadTickets", {
      token,
      kind,
      createdAt: now,
      expiresAt: now + UPLOAD_TICKET_TTL_MS,
      ...(userId ? { userId } : {}),
    });

    return { token, expiresAt: now + UPLOAD_TICKET_TTL_MS };
  },
});

/** Public: exchange a valid ticket for a storage upload URL (single use). */
export const generateUploadUrl = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const ticket = await ctx.db
      .query("uploadTickets")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!ticket) {
      throw new ConvexError("رمز الرفع غير صالح أو منتهي");
    }

    const check = isUploadTicketUsable(ticket, token, Date.now());
    if (!check.ok) {
      throw new ConvexError(check.reason);
    }

    // Single-use: consume the ticket BEFORE handing out the URL.
    await ctx.db.patch(ticket._id, { usedAt: Date.now() });
    return await ctx.storage.generateUploadUrl();
  },
});

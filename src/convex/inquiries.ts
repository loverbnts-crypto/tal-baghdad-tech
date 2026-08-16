import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { inquiryStatusValidator, type InquiryStatus } from "./schema";
import { isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import {
  buildRateLimitError,
  countWithinWindow,
  INQUIRY_RATE_MAX_PER_WINDOW,
  INQUIRY_RATE_WINDOW_MS,
  isRateLimited,
} from "./rateLimit";
import {
  mutation,
  query,
  type QueryCtx,
  type MutationCtx,
} from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;
export type Inquiry = Doc<"inquiries">;

/** Light phone normalization (0XXXXXXXXX) — shared for dedupe & WhatsApp. */
function normalizePhone(raw: string): string {
  let p = raw.replace(/[^\d]/g, "");
  if (p.startsWith("964")) p = `0${p.slice(3)}`;
  if (p.length === 10 && p.startsWith("0")) return p;
  return p;
}

/* ------------------------------------------------------------------ */
/*  Authorization guard                                               */
/* ------------------------------------------------------------------ */

/** Throws unless the caller is signed in with any ACTIVE staff role
 *  (suspended staff are rejected even with an old session). */
async function requireStaffAccess(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (!user || !isStaffRole(user.role) || isStaffSuspended(user)) {
    throw new ConvexError("غير مصرح — هذه المنطقة للمشرفين فقط");
  }
  return { userId, user };
}

/* ------------------------------------------------------------------ */
/*  Public mutation — send a contact message                           */
/* ------------------------------------------------------------------ */

/** Public: submit a contact/inquiry message from the customer website. */
export const create = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    subject: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    const phone = normalizePhone(args.phone);
    const subject = args.subject.trim();
    const message = args.message.trim();
    const email = args.email?.trim() || undefined;

    if (!name) throw new ConvexError("يرجى إدخال الاسم");
    if (!/^0\d{9,10}$/.test(phone)) {
      throw new ConvexError("يرجى إدخال رقم هاتف صحيح (مثال: 07701234567)");
    }
    if (!subject) throw new ConvexError("يرجى إدخال الموضوع");
    if (!message) throw new ConvexError("يرجى كتابة الرسالة");
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      throw new ConvexError("يرجى إدخال بريد إلكتروني صحيح");
    }

    // ---- rate limit: stop inquiry flooding (server-side) ---------------
    // Counts only already-persisted inquiries for the caller's key inside the
    // sliding window (by_phone index — no schema change). The decision is
    // derived entirely from the database, so the limit cannot be bypassed by
    // editing frontend values. Failed validation attempts above never consume
    // quota, so retrying with corrected input is always allowed.
    const userId = await getAuthUserId(ctx);
    const recentInquiries = await ctx.db
      .query("inquiries")
      .withIndex("by_phone", (q) => q.eq("phone", phone))
      .order("desc")
      .take(50);
    const inquiriesInWindow = countWithinWindow(
      recentInquiries.map((i) => i._creationTime),
      Date.now(),
      INQUIRY_RATE_WINDOW_MS,
    );
    if (isRateLimited(inquiriesInWindow, INQUIRY_RATE_MAX_PER_WINDOW)) {
      throw new ConvexError(buildRateLimitError("inquiry"));
    }

    const inquiryId = await ctx.db.insert("inquiries", {
      name,
      phone,
      email,
      subject,
      message,
      status: "new",
    });

    return await ctx.db.get(inquiryId);
  },
});

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

/** Staff: inbox list with optional search (name/phone/subject) + status filter. */
export const list = query({
  args: {
    search: v.optional(v.string()),
    status: v.optional(inquiryStatusValidator),
  },
  handler: async (ctx, args) => {
    await requireStaffAccess(ctx);

    const all = await ctx.db.query("inquiries").order("desc").take(500);
    const q = (args.search ?? "").trim().toLowerCase();

    return all.filter((i) => {
      if (args.status && i.status !== args.status) return false;
      if (q) {
        const hay = `${i.name} ${i.phone} ${i.subject} ${i.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },
});

/** Staff: one inquiry by id (detail view). */
export const get = query({
  args: { id: v.id("inquiries") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const inquiry = await ctx.db.get(id);
    if (!inquiry) throw new ConvexError("الرسالة غير موجودة");
    return inquiry;
  },
});

/** Staff: inbox counters — powers the new-messages badge & tabs. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);
    const all = await ctx.db.query("inquiries").take(500);

    const byStatus: Record<InquiryStatus, number> = {
      new: 0,
      read: 0,
      archived: 0,
    };
    for (const i of all) byStatus[i.status] += 1;

    return {
      total: all.length,
      newCount: byStatus.new,
      byStatus,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Staff mutations                                                    */
/* ------------------------------------------------------------------ */

/** Staff: mark an inquiry as read (leaves archived ones archived). */
export const markRead = mutation({
  args: { id: v.id("inquiries") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const inquiry = await ctx.db.get(id);
    if (!inquiry) throw new ConvexError("الرسالة غير موجودة");
    if (inquiry.status === "new") {
      await ctx.db.patch(id, { status: "read", readAt: Date.now() });
    }
    return { ok: true };
  },
});

/** Staff: mark a message as unread (back to new). */
export const markUnread = mutation({
  args: { id: v.id("inquiries") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const inquiry = await ctx.db.get(id);
    if (!inquiry) throw new ConvexError("الرسالة غير موجودة");
    if (inquiry.status === "read") {
      await ctx.db.patch(id, { status: "new", readAt: undefined });
    }
    return { ok: true };
  },
});

/** Staff: archive an inquiry (kept out of the active inbox). */
export const archive = mutation({
  args: { id: v.id("inquiries") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const inquiry = await ctx.db.get(id);
    if (!inquiry) throw new ConvexError("الرسالة غير موجودة");
    await ctx.db.patch(id, { status: "archived" });
    return { ok: true };
  },
});

/** Staff: restore an archived inquiry to the active inbox (as read). */
export const unarchive = mutation({
  args: { id: v.id("inquiries") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const inquiry = await ctx.db.get(id);
    if (!inquiry) throw new ConvexError("الرسالة غير موجودة");
    await ctx.db.patch(id, {
      status: inquiry.readAt ? "read" : "new",
      readAt: inquiry.readAt ?? Date.now(),
    });
    return { ok: true };
  },
});

/** Staff: permanently delete an inquiry. */
export const remove = mutation({
  args: { id: v.id("inquiries") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const inquiry = await ctx.db.get(id);
    if (!inquiry) throw new ConvexError("الرسالة غير موجودة");
    await ctx.db.delete(id);
    return { ok: true };
  },
});

/** Staff: save private reply notes on an inquiry. */
export const updateReplyNotes = mutation({
  args: {
    id: v.id("inquiries"),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, notes }) => {
    await requireStaffAccess(ctx);
    const inquiry = await ctx.db.get(id);
    if (!inquiry) throw new ConvexError("الرسالة غير موجودة");
    await ctx.db.patch(id, { replyNotes: notes?.trim() || undefined });
    return { ok: true };
  },
});

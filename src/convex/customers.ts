import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { customerTierValidator, type CustomerTier } from "./schema";
import { isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";

type Ctx = QueryCtx | MutationCtx;

/* ------------------------------------------------------------------ */
/*  Loyalty tier thresholds                                            */
/* ------------------------------------------------------------------ */

/** A customer becomes VIP after spending this much (IQD) on delivered orders… */
export const VIP_SPEND_THRESHOLD = 500_000;
/** …or after this many delivered orders. */
export const VIP_ORDER_THRESHOLD = 5;

/**
 * New → first order only.
 * Returning → 2+ orders but not yet VIP.
 * VIP → high spending (delivered) or enough delivered orders.
 */
export function computeTier(
  orderCount: number,
  completedOrders: number,
  totalSpent: number,
): CustomerTier {
  if (
    totalSpent >= VIP_SPEND_THRESHOLD ||
    completedOrders >= VIP_ORDER_THRESHOLD
  ) {
    return "vip";
  }
  if (orderCount >= 2) return "returning";
  return "new";
}

/* ------------------------------------------------------------------ */
/*  Phone normalization (shared with orders.ts)                        */
/* ------------------------------------------------------------------ */

/** Normalize a phone number to 0XXXXXXXXX (Iraqi format). */
export function normalizePhone(raw: string): string {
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
/*  Automatic customer upsert — called after every order write         */
/* ------------------------------------------------------------------ */

/**
 * Rebuild a customer profile from ALL of their orders (matched by
 * normalized phone). Called by orders.ts after createOrder and after every
 * status change, so order count, totals, dates and tier always reflect the
 * live order history — one profile per phone, never duplicates.
 *
 * Spending rules:
 *  - totalSpent counts DELIVERED orders only (cancelled and in-flight
 *    orders never contribute to a customer's spend).
 *  - orderCount counts every order (all statuses).
 *  - completedOrders counts delivered orders.
 */
export async function recomputeCustomer(ctx: MutationCtx, phoneRaw: string) {
  const phone = normalizePhone(phoneRaw);
  const orders = await ctx.db
    .query("orders")
    .withIndex("by_customer_phone", (q) => q.eq("customer.phone", phone))
    .order("desc")
    .take(500);

  const orderCount = orders.length;
  const completedOrders = orders.filter((o) => o.status === "delivered").length;
  // Delivered-only spending: cancelled orders must NOT count toward spend.
  const totalSpent = orders
    .filter((o) => o.status === "delivered")
    .reduce((sum, o) => sum + o.total, 0);
  const firstOrderDate = orders.length
    ? Math.min(...orders.map((o) => o._creationTime))
    : Date.now();
  const lastOrderDate = orders.length ? orders[0]._creationTime : Date.now();
  const tier = computeTier(orderCount, completedOrders, totalSpent);

  // Profile details come from the most recent order.
  const latest = orders[0];
  const profile = latest
    ? {
        name: latest.customer.name,
        altPhone: latest.customer.altPhone,
        governorate: latest.customer.governorate,
        city: latest.customer.city,
        address: latest.customer.address,
        landmark: latest.customer.landmark,
      }
    : {
        name: "",
        governorate: undefined,
        city: undefined,
        address: undefined,
        landmark: undefined,
        altPhone: undefined,
      };

  const existing = await ctx.db
    .query("customers")
    .withIndex("by_phone", (q) => q.eq("phone", phone))
    .first();

  if (existing) {
    await ctx.db.patch(existing._id, {
      ...profile,
      orderCount,
      completedOrders,
      totalSpent,
      firstOrderDate,
      lastOrderDate,
      tier,
    });
  } else {
    // Mint a sequential customer number from the settings counter.
    const settings = await ctx.db.query("storeSettings").first();
    const next =
      (settings?.lastCustomerNumber ?? settings?.lastOrderNumber ?? 1000) + 1;
    if (settings) {
      await ctx.db.patch(settings._id, { lastCustomerNumber: next });
    } else {
      await ctx.db.insert("storeSettings", {
        karbalaFee: 3000,
        otherFee: 7000,
        lastOrderNumber: 1000,
        lastCustomerNumber: next,
      });
    }
    await ctx.db.insert("customers", {
      customerNumber: next,
      phone,
      ...profile,
      orderCount,
      completedOrders,
      totalSpent,
      firstOrderDate,
      lastOrderDate,
      tier,
    });
  }
}

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

export const list = query({
  args: {
    search: v.optional(v.string()),
    governorate: v.optional(v.string()),
    tier: v.optional(customerTierValidator),
    sort: v.optional(
      v.union(
        v.literal("newest"),
        v.literal("oldest"),
        v.literal("orders"),
        v.literal("spending"),
      ),
    ),
  },
  handler: async (ctx, args) => {
    await requireStaffAccess(ctx);

    const all = await ctx.db.query("customers").order("desc").take(1000);
    const q = (args.search ?? "").trim().toLowerCase();
    const sort = args.sort ?? "newest";

    const filtered = all.filter((c) => {
      if (args.governorate && c.governorate !== args.governorate) return false;
      if (args.tier && c.tier !== args.tier) return false;
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.governorate ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    switch (sort) {
      case "oldest":
        filtered.sort((a, b) => a.lastOrderDate - b.lastOrderDate);
        break;
      case "orders":
        filtered.sort((a, b) => b.orderCount - a.orderCount);
        break;
      case "spending":
        filtered.sort((a, b) => b.totalSpent - a.totalSpent);
        break;
      default:
        filtered.sort((a, b) => b.lastOrderDate - a.lastOrderDate);
    }

    return filtered;
  },
});

/** Staff: one customer by id + their full order history. */
export const get = query({
  args: { id: v.id("customers") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const customer = await ctx.db.get(id);
    if (!customer) throw new ConvexError("العميل غير موجود");

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_customer_phone", (q) =>
        q.eq("customer.phone", customer.phone),
      )
      .order("desc")
      .take(200);

    return { customer, orders };
  },
});

/** Staff: aggregate counters for the customers page header. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);
    const all = await ctx.db.query("customers").take(1000);

    const byTier: Record<CustomerTier, number> = {
      new: 0,
      returning: 0,
      vip: 0,
    };
    let totalSpent = 0;
    for (const c of all) {
      byTier[c.tier] += 1;
      totalSpent += c.totalSpent;
    }
    return {
      total: all.length,
      byTier,
      totalSpent,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Staff mutations                                                    */
/* ------------------------------------------------------------------ */

/** Staff: save private admin notes about a customer. */
export const updateNotes = mutation({
  args: {
    id: v.id("customers"),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, notes }) => {
    await requireStaffAccess(ctx);
    const customer = await ctx.db.get(id);
    if (!customer) throw new ConvexError("العميل غير موجود");
    await ctx.db.patch(id, { notes: notes?.trim() || undefined });
    return { ok: true };
  },
});

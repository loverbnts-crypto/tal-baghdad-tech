import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import type { CustomerTier, OrderStatus } from "./schema";
import { isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import { query, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

/* ------------------------------------------------------------------ */
/*  Authorization guard                                               */
/* ------------------------------------------------------------------ */

/** Throws unless the caller is signed in with any ACTIVE staff role
 *  (suspended staff are rejected even with an old session). */
async function requireStaffAccess(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (!user || !isStaffRole(user.role) || isStaffSuspended(user)) {
    throw new ConvexError("غير مصرح — هذه المنطقة للمشرفين فقط");
  }
  return { userId, user };
}

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface ProductRank {
  productId: string;
  nameAr: string;
  nameEn?: string;
  image?: string;
  price: number;
  stockQuantity: number;
  qtySold: number;
  revenue: number;
}

const DEFAULT_LOW_STOCK_THRESHOLD = 5;

/* ------------------------------------------------------------------ */
/*  Overview — the dashboard stat cards                                */
/* ------------------------------------------------------------------ */

export const overview = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);

    const [orders, customers, products] = await Promise.all([
      ctx.db.query("orders").take(500),
      ctx.db.query("customers").take(1000),
      ctx.db.query("products").take(500),
    ]);

    const now = new Date();
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    let totalRevenue = 0;
    let deliveredRevenue = 0;
    let todayRevenue = 0;
    let monthRevenue = 0;
    let newOrders = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;

    for (const o of orders) {
      if (o.status === "cancelled") {
        cancelledOrders += 1;
        continue;
      }
      totalRevenue += o.total;
      if (o.status === "delivered") deliveredRevenue += o.total;
      if (o._creationTime >= startOfDay) todayRevenue += o.total;
      if (o._creationTime >= startOfMonth) monthRevenue += o.total;
      if (o.status === "new") newOrders += 1;
      if (o.status === "delivered") completedOrders += 1;
    }

    let lowStockProducts = 0;
    let outOfStockProducts = 0;
    for (const p of products) {
      const qty = p.stockQuantity ?? 0;
      if (qty <= 0) outOfStockProducts += 1;
      else if (qty <= (p.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD)) {
        lowStockProducts += 1;
      }
    }

    return {
      totalRevenue,
      deliveredRevenue,
      todayRevenue,
      monthRevenue,
      totalOrders: orders.length,
      newOrders,
      completedOrders,
      cancelledOrders,
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStockProducts,
      outOfStockProducts,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Sales analytics — daily series for the charts                      */
/* ------------------------------------------------------------------ */

/** Local YYYY-MM-DD key for a timestamp. */
function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export const sales = query({
  args: { days: v.number() },
  handler: async (ctx, { days }) => {
    await requireStaffAccess(ctx);
    const clamped = Math.min(Math.max(Math.floor(days), 1), 1095);
    const all = await ctx.db.query("orders").take(500);

    const today = new Date();
    const start = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - (clamped - 1),
    );

    const buckets = new Map<
      string,
      { revenue: number; orders: number; delivered: number }
    >();
    for (let i = 0; i < clamped; i++) {
      const d = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + i,
      );
      buckets.set(dayKey(d.getTime()), { revenue: 0, orders: 0, delivered: 0 });
    }

    for (const o of all) {
      const b = buckets.get(dayKey(o._creationTime));
      if (!b) continue;
      b.orders += 1;
      if (o.status === "delivered") b.delivered += 1;
      // Revenue counts every non-cancelled order (in-flight + delivered).
      if (o.status !== "cancelled") b.revenue += o.total;
    }

    const series = [...buckets.entries()].map(([date, b]) => ({
      date,
      revenue: b.revenue,
      orders: b.orders,
      delivered: b.delivered,
    }));
    const totals = series.reduce(
      (acc, p) => ({
        revenue: acc.revenue + p.revenue,
        orders: acc.orders + p.orders,
        delivered: acc.delivered + p.delivered,
      }),
      { revenue: 0, orders: 0, delivered: 0 },
    );

    return { days: clamped, series, totals };
  },
});

/* ------------------------------------------------------------------ */
/*  Top products — best/least sellers + stock alerts                   */
/* ------------------------------------------------------------------ */

export const topProducts = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);

    const [orders, products] = await Promise.all([
      ctx.db.query("orders").take(500),
      ctx.db.query("products").take(500),
    ]);

    // Sold quantity + revenue from NON-cancelled orders (items snapshot).
    const sold = new Map<
      string,
      { qty: number; revenue: number; nameAr: string; nameEn?: string; image?: string }
    >();
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      for (const it of o.items) {
        const cur = sold.get(it.productId) ?? {
          qty: 0,
          revenue: 0,
          nameAr: it.nameAr,
          nameEn: it.nameEn,
          image: it.image,
        };
        cur.qty += it.quantity;
        cur.revenue += it.price * it.quantity;
        sold.set(it.productId, cur);
      }
    }

    const stockBy = new Map(products.map((p) => [p._id, p]));

    const toRank = (
      id: string,
      cur: { qty: number; revenue: number; nameAr: string; nameEn?: string; image?: string },
    ): ProductRank => {
      const p = stockBy.get(id as Id<"products">);
      return {
        productId: id,
        nameAr: cur.nameAr,
        nameEn: cur.nameEn,
        image: cur.image,
        price: p?.price ?? 0,
        stockQuantity: p?.stockQuantity ?? 0,
        qtySold: cur.qty,
        revenue: cur.revenue,
      };
    };

    const ranks = [...sold.entries()].map(([id, cur]) => toRank(id, cur));
    const best = [...ranks]
      .sort((a, b) => b.qtySold - a.qtySold || b.revenue - a.revenue)
      .slice(0, 8);
    const least = ranks
      .filter((r) => r.qtySold > 0)
      .sort((a, b) => a.qtySold - b.qtySold || a.revenue - b.revenue)
      .slice(0, 5);

    const outOfStock: ProductRank[] = [];
    const lowStock: ProductRank[] = [];
    for (const p of products) {
      const qty = p.stockQuantity ?? 0;
      const soldInfo = sold.get(p._id);
      const rank: ProductRank = {
        productId: p._id,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        image: p.images?.[0]?.url,
        price: p.price,
        stockQuantity: qty,
        qtySold: soldInfo?.qty ?? 0,
        revenue: soldInfo?.revenue ?? 0,
      };
      if (qty <= 0) outOfStock.push(rank);
      else if (qty <= (p.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD)) {
        lowStock.push(rank);
      }
    }

    return {
      best,
      least,
      outOfStock: outOfStock.sort((a, b) => b.price - a.price).slice(0, 8),
      lowStock: lowStock
        .sort((a, b) => a.stockQuantity - b.stockQuantity)
        .slice(0, 8),
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Customer analytics                                                 */
/* ------------------------------------------------------------------ */

export const customersAnalytics = query({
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

    const topSpenders = [...all]
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 8)
      .map((c) => ({
        customerNumber: c.customerNumber,
        name: c.name,
        phone: c.phone,
        governorate: c.governorate,
        tier: c.tier,
        orderCount: c.orderCount,
        totalSpent: c.totalSpent,
        lastOrderDate: c.lastOrderDate,
      }));

    return { total: all.length, byTier, totalSpent, topSpenders };
  },
});

/* ------------------------------------------------------------------ */
/*  Order analytics                                                    */
/* ------------------------------------------------------------------ */

export const ordersAnalytics = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);
    const all = await ctx.db.query("orders").take(500);

    const byStatus: Record<OrderStatus, number> = {
      new: 0,
      confirmed: 0,
      preparing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    const byGov = new Map<string, number>();
    let deliveredRevenue = 0;
    for (const o of all) {
      byStatus[o.status] += 1;
      const g = o.customer.governorate?.trim() || "غير محدد";
      byGov.set(g, (byGov.get(g) ?? 0) + 1);
      if (o.status === "delivered") deliveredRevenue += o.total;
    }

    const nonCancelled = all.filter((o) => o.status !== "cancelled");
    const averageOrderValue = nonCancelled.length
      ? Math.round(
          nonCancelled.reduce((s, o) => s + o.total, 0) / nonCancelled.length,
        )
      : 0;
    const deliverySuccessRate = all.length
      ? Math.round((byStatus.delivered / all.length) * 1000) / 10
      : 0;
    const cancellationRate = all.length
      ? Math.round((byStatus.cancelled / all.length) * 1000) / 10
      : 0;

    const byGovernorate = [...byGov.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      byStatus,
      byGovernorate,
      averageOrderValue,
      deliverySuccessRate,
      cancellationRate,
      deliveredRevenue,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Recent activity                                                    */
/* ------------------------------------------------------------------ */

export const activity = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);
    const [orders, customers, products, inquiries] = await Promise.all([
      ctx.db.query("orders").order("desc").take(6),
      ctx.db.query("customers").order("desc").take(6),
      ctx.db.query("products").order("desc").take(6),
      ctx.db.query("inquiries").order("desc").take(6),
    ]);
    return { orders, customers, products, inquiries };
  },
});

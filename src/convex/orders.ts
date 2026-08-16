import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  deliveryMethodValidator,
  orderStatusValidator,
  paymentMethodValidator,
  type OrderStatus,
} from "./schema";
import { isStaffRole, ROLES } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import { canViewOrder } from "./orderAccess";
import { normalizePhone, recomputeCustomer } from "./customers";
import { applyCoupon, normalizeCode, type CouponApplyItem } from "./coupons";
import {
  buildRateLimitError,
  countWithinWindow,
  isRateLimited,
  ORDER_RATE_MAX_PER_WINDOW,
  ORDER_RATE_WINDOW_MS,
} from "./rateLimit";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { generateWarrantiesForOrder } from "./warranties";

type Ctx = QueryCtx | MutationCtx;

/* ------------------------------------------------------------------ */
/*  Defaults & helpers                                                 */
/* ------------------------------------------------------------------ */

export const DEFAULT_KARBALA_FEE = 3000;
export const DEFAULT_OTHER_FEE = 7000;
export const DEFAULT_ORDER_START = 1000;

/** Append a status event to an order's statusHistory (for the timeline). */
async function pushStatusEvent(
  ctx: MutationCtx,
  orderId: string,
  status: OrderStatus,
) {
  const order = await ctx.db.get(orderId as Doc<"orders">["_id"]);
  if (!order) return;
  const history = order.statusHistory ?? [];
  // Avoid duplicating consecutive identical statuses.
  if (history.length > 0 && history[history.length - 1].status === status) {
    return;
  }
  await ctx.db.patch(orderId as Doc<"orders">["_id"], {
    statusHistory: [...history, { status, at: Date.now() }],
  });
}

/* ------------------------------------------------------------------ */
/*  Authorization guards                                              */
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

/** Throws unless the caller may change checkout settings (Super Admin / Admin). */
async function requireShippingSettingsAccess(ctx: Ctx) {
  const authed = await requireStaffAccess(ctx);
  if (
    authed.user.role !== ROLES.SUPER_ADMIN &&
    authed.user.role !== ROLES.ADMIN
  ) {
    throw new ConvexError("غير مصرح — تعديل إعدادات الشحن للمشرفين فقط");
  }
  return authed;
}

/* ------------------------------------------------------------------ */
/*  Public queries (no auth)                                           */
/* ------------------------------------------------------------------ */

/** Public: current delivery fees so the checkout page can price shipping. */
export const getShippingSettings = query({
  args: {},
  handler: async (ctx) => {
    const s = await ctx.db.query("storeSettings").first();
    return {
      karbalaFee: s?.karbalaFee ?? DEFAULT_KARBALA_FEE,
      otherFee: s?.otherFee ?? DEFAULT_OTHER_FEE,
    };
  },
});

/** Public: an order by its number + the phone used at checkout.
 *  Ownership is verified server-side (src/convex/orderAccess.ts): the number
 *  alone never reveals anything — the caller must prove the exact phone.
 *  Returns null for a missing order OR a phone mismatch (no data leaks). */
export const getOrderByNumber = query({
  args: { orderNumber: v.string(), phone: v.string() },
  handler: async (ctx, { orderNumber, phone }) => {
    const order = await ctx.db
      .query("orders")
      .withIndex("by_orderNumber", (q) => q.eq("orderNumber", orderNumber))
      .first();
    if (!order) return null;
    // A missing/blank phone never matches — ownership must always be proven.
    if (!canViewOrder(order, phone)) return null;
    return order;
  },
});

/* ------------------------------------------------------------------ */
/*  Customer queries (signed-in customers only)                        */
/* ------------------------------------------------------------------ */

/** Customer: the signed-in customer's own orders, newest first. */
export const myOrders = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    return await ctx.db
      .query("orders")
      .withIndex("by_customerId", (q) => q.eq("customerId", userId))
      .order("desc")
      .take(100);
  },
});

/* ------------------------------------------------------------------ */
/*  Public mutation — create an order                                  */
/* ------------------------------------------------------------------ */

/**
 * Place an order from the storefront (guests allowed).
 *
 * Everything financial is computed here, server-side, from the products
 * table — the client only sends product ids and quantities, so prices and
 * stock can never be tampered with. Stock is decremented atomically, an
 * order number is minted from the storeSettings counter, and a full snapshot
 * (customer info, items, prices, shipping, totals, payment & delivery
 * methods, coupon, date, status history) is persisted permanently. The
 * customer profile is then auto-created/updated (one profile per phone,
 * never duplicates).
 *
 * When a coupon code is supplied it is re-validated here (the exact same
 * rules as the checkout preview), its discount is applied to the total, and
 * usage counters + a usage record are written atomically.
 *
 * Rate limiting: before anything is written, the caller's recent orders
 * inside the sliding window are counted server-side (see rateLimit.ts). The
 * limit is keyed by the signed-in user id when available, otherwise the
 * normalized phone, and only already-persisted orders count — so retrying
 * after a validation error is never penalized and the limit cannot be
 * bypassed from the frontend.
 */
export const createOrder = mutation({
  args: {
    customer: v.object({
      name: v.string(),
      phone: v.string(),
      altPhone: v.optional(v.string()),
      governorate: v.string(),
      city: v.string(),
      address: v.string(),
      landmark: v.optional(v.string()),
      notes: v.optional(v.string()),
    }),
    items: v.array(
      v.object({
        productId: v.id("products"),
        quantity: v.number(),
      }),
    ),
    paymentMethod: paymentMethodValidator,
    deliveryMethod: deliveryMethodValidator,
    couponCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // ---- validate the customer info --------------------------------
    const name = args.customer.name.trim();
    const phone = normalizePhone(args.customer.phone);
    const governorate = args.customer.governorate.trim();
    const city = args.customer.city.trim();
    const address = args.customer.address.trim();
    const altPhone = args.customer.altPhone?.trim() || undefined;
    const landmark = args.customer.landmark?.trim() || undefined;
    const notes = args.customer.notes?.trim() || undefined;

    if (!name) throw new ConvexError("يرجى إدخال الاسم الكامل");
    if (!/^0\d{9,10}$/.test(phone)) {
      throw new ConvexError("يرجى إدخال رقم هاتف صحيح (مثال: 07701234567)");
    }
    if (!governorate) throw new ConvexError("يرجى اختيار المحافظة");
    if (!city) throw new ConvexError("يرجى إدخال المدينة أو القضاء");
    if (!address) throw new ConvexError("يرجى إدخال العنوان الكامل");
    if (args.items.length === 0) throw new ConvexError("السلة فارغة");

    // ---- rate limit: protect checkout from scripted flooding ---------
    // Keyed by the signed-in user id when available (stable, cannot be
    // rotated by editing the form), otherwise the normalized phone — the
    // business identity the whole store uses. Counts only already-persisted
    // orders inside the sliding window via the existing indexes (no schema
    // change); failed validation attempts never consume quota. The decision
    // is derived entirely from the database, so editing frontend values
    // cannot bypass it.
    const userId = await getAuthUserId(ctx);
    const recentOrders = userId
      ? await ctx.db
          .query("orders")
          .withIndex("by_customerId", (q) => q.eq("customerId", userId))
          .order("desc")
          .take(50)
      : await ctx.db
          .query("orders")
          .withIndex("by_customer_phone", (q) => q.eq("customer.phone", phone))
          .order("desc")
          .take(50);
    const ordersInWindow = countWithinWindow(
      recentOrders.map((o) => o._creationTime),
      Date.now(),
      ORDER_RATE_WINDOW_MS,
    );
    if (isRateLimited(ordersInWindow, ORDER_RATE_MAX_PER_WINDOW)) {
      throw new ConvexError(buildRateLimitError("order"));
    }

    // ---- shipping fees from store settings --------------------------
    let settings = await ctx.db.query("storeSettings").first();
    const karbalaFee = settings?.karbalaFee ?? DEFAULT_KARBALA_FEE;
    const otherFee = settings?.otherFee ?? DEFAULT_OTHER_FEE;

    // ---- snapshot items, compute totals, decrement stock ------------
    let subtotal = 0;
    let discount = 0;
    const items: Doc<"orders">["items"] = [];
    const couponItems: CouponApplyItem[] = [];
    for (const line of args.items) {
      const qty = Math.floor(line.quantity);
      if (qty < 1) throw new ConvexError("كمية غير صالحة");

      const product = await ctx.db.get(line.productId);
      if (!product) throw new ConvexError("أحد المنتجات غير موجود");
      if (product.isAvailable === false) {
        throw new ConvexError(`المنتج "${product.nameAr}" غير متوفر حالياً`);
      }
      const stock = product.stockQuantity ?? 0;
      if (stock < qty) {
        throw new ConvexError(
          `المنتج "${product.nameAr}" متوفر بكمية ${stock} فقط`,
        );
      }

      subtotal += product.price * qty;
      const old = product.oldPrice ?? 0;
      if (old > product.price) discount += (old - product.price) * qty;

      items.push({
        productId: product._id,
        nameAr: product.nameAr,
        nameEn: product.nameEn,
        image: product.images?.[0]?.url,
        price: product.price,
        oldPrice: product.oldPrice,
        quantity: qty,
      });
      couponItems.push({
        productId: product._id,
        category: product.category,
        price: product.price,
        quantity: qty,
      });

      await ctx.db.patch(product._id, { stockQuantity: stock - qty });
    }

    const shippingFee =
      args.deliveryMethod === "karbala" ? karbalaFee : otherFee;
    const estimatedDelivery =
      args.deliveryMethod === "karbala"
        ? "خلال 24 ساعة (داخل كربلاء)"
        : "خلال 2 - 5 أيام عمل (بقية المحافظات)";

    // ---- coupon (server-side validation + discount) -----------------
    let couponDiscount = 0;
    let freeShipping = false;
    let couponSnapshot: Doc<"orders">["coupon"];
    if (args.couponCode?.trim()) {
      const code = normalizeCode(args.couponCode);
      const coupon = await ctx.db
        .query("coupons")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
      if (!coupon) {
        throw new ConvexError("كوبون غير صحيح — تحقق من الرمز");
      }
      const applied = await applyCoupon(ctx, coupon, {
        phone,
        subtotal,
        discount,
        shippingFee,
        deliveryMethod: args.deliveryMethod,
        items: couponItems,
      });
      couponDiscount = applied.discount;
      freeShipping = applied.freeShipping;
      couponSnapshot = {
        code: coupon.code,
        type: coupon.type,
        discount: applied.discount,
      };
    }

    const finalShippingFee = freeShipping ? 0 : shippingFee;
    const total =
      subtotal - discount + finalShippingFee - couponDiscount;

    // ---- mint the sequential order number ---------------------------
    const nextNumber = (settings?.lastOrderNumber ?? DEFAULT_ORDER_START) + 1;
    if (settings) {
      await ctx.db.patch(settings._id, { lastOrderNumber: nextNumber });
    } else {
      await ctx.db.insert("storeSettings", {
        karbalaFee,
        otherFee,
        lastOrderNumber: nextNumber,
      });
    }
    const orderNumber = `TB-${nextNumber}`;

    // ---- persist the order ------------------------------------------
    const orderId = await ctx.db.insert("orders", {
      orderNumber,
      status: "new",
      statusHistory: [{ status: "new", at: Date.now() }],
      customer: {
        name,
        phone,
        altPhone,
        governorate,
        city,
        address,
        landmark,
        notes,
      },
      items,
      subtotal,
      discount,
      shippingFee: finalShippingFee,
      total,
      paymentMethod: args.paymentMethod,
      deliveryMethod: args.deliveryMethod,
      estimatedDelivery,
      customerId: userId ?? undefined,
      coupon: couponSnapshot,
    });

    // ---- record coupon usage atomically with the order --------------
    if (args.couponCode?.trim() && couponSnapshot) {
      const code = couponSnapshot.code;
      const coupon = await ctx.db
        .query("coupons")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
      if (coupon) {
        await ctx.db.patch(coupon._id, {
          usageCount: coupon.usageCount + 1,
          totalDiscountGiven: coupon.totalDiscountGiven + couponDiscount,
          revenueGenerated: coupon.revenueGenerated + total,
        });
        await ctx.db.insert("couponUsages", {
          couponId: coupon._id,
          code,
          customerPhone: phone,
          orderId,
          discount: couponDiscount,
          orderTotal: total,
          usedAt: Date.now(),
        });
      }
    }

    // ---- auto-create / update the customer profile ------------------
    // One profile per normalized phone — a returning customer updates the
    // same record (order count, spending, dates, tier) instead of creating
    // a duplicate.
    await recomputeCustomer(ctx, phone);

    return await ctx.db
      .query("orders")
      .withIndex("by_orderNumber", (q) => q.eq("orderNumber", orderNumber))
      .first();
  },
});

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

/** Staff: orders with optional search (number/name/phone) + status filter. */
export const list = query({
  args: {
    search: v.optional(v.string()),
    status: v.optional(orderStatusValidator),
  },
  handler: async (ctx, args) => {
    await requireStaffAccess(ctx);

    const all = await ctx.db.query("orders").order("desc").take(300);
    const q = (args.search ?? "").trim().toLowerCase();

    return all.filter((o) => {
      if (args.status && o.status !== args.status) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customer.name} ${o.customer.phone} ${o.customer.governorate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },
});

/** Staff: status counters — powers the new-orders badge & overview. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);
    const all = await ctx.db.query("orders").take(300);

    const byStatus: Record<OrderStatus, number> = {
      new: 0,
      confirmed: 0,
      preparing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of all) byStatus[o.status] += 1;

    return {
      total: all.length,
      newCount: byStatus.new,
      byStatus,
    };
  },
});

/** Staff: a single order by id (full detail view). */
export const get = query({
  args: { id: v.id("orders") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const order = await ctx.db.get(id);
    if (!order) throw new ConvexError("الطلب غير موجود");
    return order;
  },
});

/* ------------------------------------------------------------------ */
/*  Staff mutations                                                    */
/* ------------------------------------------------------------------ */

/** Staff: change the status of an order (new → confirmed → …). */
export const updateStatus = mutation({
  args: {
    id: v.id("orders"),
    status: orderStatusValidator,
  },
  handler: async (ctx, { id, status }) => {
    await requireStaffAccess(ctx);
    const order = await ctx.db.get(id);
    if (!order) throw new ConvexError("الطلب غير موجود");

    await ctx.db.patch(id, { status });
    await pushStatusEvent(ctx, order._id, status);

    // Keep the customer profile (completed orders, spending, tier) in sync.
    await recomputeCustomer(ctx, order.customer.phone);

    // Automatically generate a warranty certificate for every product line
    // item when the order is marked delivered (idempotent per order).
    if (status === "delivered") {
      await generateWarrantiesForOrder(ctx, order);
    }

    return { ok: true, orderNumber: order.orderNumber, status };
  },
});

/** Super Admin / Admin: configure the delivery fees. */
export const updateShippingSettings = mutation({
  args: {
    karbalaFee: v.number(),
    otherFee: v.number(),
  },
  handler: async (ctx, { karbalaFee, otherFee }) => {
    await requireShippingSettingsAccess(ctx);
    if (karbalaFee < 0 || otherFee < 0) {
      throw new ConvexError("لا يمكن أن تكون رسوم الشحن سالبة");
    }

    const settings = await ctx.db.query("storeSettings").first();
    if (settings) {
      await ctx.db.patch(settings._id, {
        karbalaFee: Math.round(karbalaFee),
        otherFee: Math.round(otherFee),
      });
    } else {
      await ctx.db.insert("storeSettings", {
        karbalaFee: Math.round(karbalaFee),
        otherFee: Math.round(otherFee),
        lastOrderNumber: DEFAULT_ORDER_START,
      });
    }
    return { ok: true };
  },
});

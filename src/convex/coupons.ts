import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  couponAppliesToValidator,
  couponCustomerLimitValidator,
  couponTypeValidator,
  deliveryMethodValidator,
} from "./schema";
import { hasSectionAccess, isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import { normalizePhone } from "./customers";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

export const DEFAULT_KARBALA_FEE = 3000;
export const DEFAULT_OTHER_FEE = 7000;

/* ------------------------------------------------------------------ */
/*  Authorization guards                                              */
/* ------------------------------------------------------------------ */

/** Throws unless the caller may manage coupons (Super Admin / Admin)
 *  and is not suspended. */
async function requireCouponsAccess(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (!user || !isStaffRole(user.role) || isStaffSuspended(user)) {
    throw new ConvexError("غير مصرح — هذه المنطقة للمشرفين فقط");
  }
  if (!hasSectionAccess(user.role, "coupons")) {
    throw new ConvexError("غير مصرح — صلاحية الكوبونات غير متاحة لدورك");
  }
  return { userId, user };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** Normalize a coupon code: trim, uppercase, collapse spaces. */
export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

function formatIqd(amount: number): string {
  return `${amount.toLocaleString("en-US")} د.ع`;
}

/** Validate the editable coupon fields and return a normalized copy. */
function sanitizeFields(fields: {
  code: string;
  type: Doc<"coupons">["type"];
  description?: string;
  discountValue: number;
  startAt?: number;
  expiresAt?: number;
  maxUses?: number;
  usesPerCustomer?: number;
  minOrderAmount?: number;
  maxDiscount?: number;
  active: boolean;
  appliesTo: Doc<"coupons">["appliesTo"];
  categoryIds?: string[];
  productIds?: Id<"products">[];
  customerLimit: Doc<"coupons">["customerLimit"];
}) {
  const code = normalizeCode(fields.code);
  if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
    throw new ConvexError(
      "رمز الكوبون يجب أن يكون 3-20 حرفاً (حروف وأرقام فقط)",
    );
  }
  if (!Number.isFinite(fields.discountValue) || fields.discountValue <= 0) {
    throw new ConvexError("قيمة الخصم يجب أن تكون أكبر من صفر");
  }
  if (
    fields.type === "percentage" &&
    fields.discountValue > 100
  ) {
    throw new ConvexError("نسبة الخصم يجب ألا تتجاوز 100٪");
  }
  if (fields.startAt && fields.expiresAt && fields.startAt > fields.expiresAt) {
    throw new ConvexError("تاريخ البداية يجب أن يسبق تاريخ الانتهاء");
  }
  if (fields.maxUses !== undefined && fields.maxUses < 1) {
    throw new ConvexError("الحد الأقصى للاستخدام يجب أن يكون 1 على الأقل");
  }
  if (fields.usesPerCustomer !== undefined && fields.usesPerCustomer < 1) {
    throw new ConvexError("الاستخدام لكل عميل يجب أن يكون 1 على الأقل");
  }
  if (
    fields.appliesTo === "categories" &&
    (!fields.categoryIds || fields.categoryIds.length === 0)
  ) {
    throw new ConvexError("اختر فئة واحدة على الأقل");
  }
  if (
    fields.appliesTo === "products" &&
    (!fields.productIds || fields.productIds.length === 0)
  ) {
    throw new ConvexError("اختر منتجاً واحداً على الأقل");
  }
  return {
    code,
    type: fields.type,
    description: fields.description?.trim() || undefined,
    discountValue: Math.round(fields.discountValue * 100) / 100,
    startAt: fields.startAt,
    expiresAt: fields.expiresAt,
    maxUses: fields.maxUses,
    usesPerCustomer: fields.usesPerCustomer,
    minOrderAmount: fields.minOrderAmount,
    maxDiscount: fields.maxDiscount,
    active: fields.active,
    appliesTo: fields.appliesTo,
    categoryIds:
      fields.appliesTo === "categories" ? fields.categoryIds : undefined,
    productIds: fields.appliesTo === "products" ? fields.productIds : undefined,
    customerLimit: fields.customerLimit,
  };
}

/* ------------------------------------------------------------------ */
/*  Shared validation engine                                           */
/* ------------------------------------------------------------------ */

export interface CouponApplyItem {
  productId: Id<"products">;
  category?: string;
  price: number;
  quantity: number;
}

export interface CouponApplyInput {
  phone: string; // normalized 0XXXXXXXXX (may be empty pre-checkout)
  subtotal: number; // sum of (unit price × qty)
  discount: number; // old-price savings
  shippingFee: number;
  deliveryMethod: Doc<"orders">["deliveryMethod"];
  items: CouponApplyItem[];
}

export interface CouponApplyResult {
  discount: number; // amount to subtract from the order total (IQD)
  freeShipping: boolean; // true when a free-shipping coupon applies
}

/**
 * Validate a coupon against real order data and compute its discount.
 *
 * Used by BOTH the public checkout preview (validate query) and the
 * createOrder mutation — so the discount the customer sees is exactly the
 * discount that gets applied, and every rule is enforced server-side.
 *
 * Throws a ConvexError with a professional Arabic message when the coupon
 * cannot be applied.
 */
export async function applyCoupon(
  ctx: Ctx,
  coupon: Doc<"coupons">,
  input: CouponApplyInput,
): Promise<CouponApplyResult> {
  const now = Date.now();

  if (!coupon.active) {
    throw new ConvexError("هذا الكوبون غير مفعّل حالياً");
  }
  if (coupon.startAt && now < coupon.startAt) {
    throw new ConvexError("هذا الكوبون سيبدأ العمل لاحقاً");
  }
  if (coupon.expiresAt && now > coupon.expiresAt) {
    throw new ConvexError("انتهت صلاحية هذا الكوبون");
  }
  if (coupon.maxUses !== undefined && coupon.usageCount >= coupon.maxUses) {
    throw new ConvexError("تم استيفاء جميع استخدامات هذا الكوبون");
  }

  const net = Math.max(input.subtotal - input.discount, 0);
  if (
    coupon.minOrderAmount !== undefined &&
    net < coupon.minOrderAmount
  ) {
    throw new ConvexError(
      `الحد الأدنى للطلب لاستخدام هذا الكوبون هو ${formatIqd(coupon.minOrderAmount)}`,
    );
  }

  // ---- per-customer usage limit ------------------------------------
  if (coupon.usesPerCustomer !== undefined) {
    if (!input.phone) {
      throw new ConvexError("أدخل رقم هاتفك أولاً لتطبيق هذا الكوبون");
    }
    const used = await ctx.db
      .query("couponUsages")
      .withIndex("by_coupon_phone", (q) =>
        q.eq("couponId", coupon._id).eq("customerPhone", input.phone),
      )
      .collect();
    if (used.length >= coupon.usesPerCustomer) {
      throw new ConvexError("لقد استخدمت هذا الكوبون مسبقاً");
    }
  }

  // ---- customer segment limit --------------------------------------
  if (coupon.customerLimit !== "everyone") {
    if (!input.phone) {
      throw new ConvexError("أدخل رقم هاتفك أولاً لتطبيق هذا الكوبون");
    }
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_phone", (q) => q.eq("phone", input.phone))
      .first();
    if (coupon.customerLimit === "first_order") {
      if (customer && customer.orderCount > 0) {
        throw new ConvexError("هذا الكوبون مخصص للطلب الأول فقط");
      }
    } else if (coupon.customerLimit === "returning") {
      if (!customer || customer.orderCount < 2) {
        throw new ConvexError("هذا الكوبون مخصص للعملاء العائدين فقط");
      }
    } else if (coupon.customerLimit === "vip") {
      if (!customer || customer.tier !== "vip") {
        throw new ConvexError("هذا الكوبون مخصص لعملاء VIP فقط");
      }
    }
  }

  // ---- applies-to eligibility --------------------------------------
  let eligibleNet = net;
  if (coupon.appliesTo === "categories") {
    const cats = new Set(coupon.categoryIds ?? []);
    eligibleNet = input.items.reduce(
      (sum, it) =>
        it.category && cats.has(it.category)
          ? sum + it.price * it.quantity
          : sum,
      0,
    );
  } else if (coupon.appliesTo === "products") {
    const pids = new Set(coupon.productIds ?? []);
    eligibleNet = input.items.reduce(
      (sum, it) =>
        pids.has(it.productId) ? sum + it.price * it.quantity : sum,
      0,
    );
  }
  if (eligibleNet <= 0) {
    throw new ConvexError("هذا الكوبون لا ينطبق على منتجات سلتك الحالية");
  }

  // ---- compute the discount ----------------------------------------
  if (coupon.type === "free_shipping") {
    return { discount: 0, freeShipping: true };
  }
  if (coupon.type === "percentage") {
    const pct = Math.min(Math.max(coupon.discountValue, 0), 100);
    let discount = Math.round((eligibleNet * pct) / 100);
    if (coupon.maxDiscount !== undefined) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
    discount = Math.min(discount, eligibleNet);
    return { discount, freeShipping: false };
  }
  // fixed amount
  return {
    discount: Math.min(coupon.discountValue, eligibleNet),
    freeShipping: false,
  };
}

/** Resolve the cart items against the products table (server-side prices). */
export async function computeOrderBase(
  ctx: Ctx,
  items: { productId: Id<"products">; quantity: number }[],
  deliveryMethod: Doc<"orders">["deliveryMethod"],
): Promise<{ subtotal: number; discount: number; shippingFee: number; items: CouponApplyItem[] }> {
  let subtotal = 0;
  let discount = 0;
  const resolved: CouponApplyItem[] = [];
  for (const line of items) {
    const qty = Math.floor(line.quantity);
    if (qty < 1) throw new ConvexError("كمية غير صالحة");
    const product = await ctx.db.get(line.productId);
    if (!product) throw new ConvexError("أحد المنتجات غير موجود");
    subtotal += product.price * qty;
    const old = product.oldPrice ?? 0;
    if (old > product.price) discount += (old - product.price) * qty;
    resolved.push({
      productId: product._id,
      category: product.category,
      price: product.price,
      quantity: qty,
    });
  }
  const settings = await ctx.db.query("storeSettings").first();
  const shippingFee =
    deliveryMethod === "karbala"
      ? (settings?.karbalaFee ?? DEFAULT_KARBALA_FEE)
      : (settings?.otherFee ?? DEFAULT_OTHER_FEE);
  return { subtotal, discount, shippingFee, items: resolved };
}

/* ------------------------------------------------------------------ */
/*  Public query — checkout coupon preview                             */
/* ------------------------------------------------------------------ */

/** Validate a coupon code against the current cart (no writes). Returns a
 *  structured result the checkout can display instantly. */
export const validate = query({
  args: {
    code: v.string(),
    items: v.array(
      v.object({
        productId: v.id("products"),
        quantity: v.number(),
      }),
    ),
    phone: v.optional(v.string()),
    deliveryMethod: v.optional(deliveryMethodValidator),
  },
  handler: async (ctx, args) => {
    const code = normalizeCode(args.code);
    if (!code) return { valid: false, message: "أدخل رمز الكوبون" };

    const coupon = await ctx.db
      .query("coupons")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (!coupon) {
      return { valid: false, message: "كوبون غير صحيح — تحقق من الرمز" };
    }

    let base;
    try {
      base = await computeOrderBase(
        ctx,
        args.items,
        args.deliveryMethod ?? "karbala",
      );
    } catch (error) {
      if (error instanceof ConvexError) {
        return { valid: false, message: String(error.data) };
      }
      throw error;
    }

    const phone = normalizePhone(args.phone ?? "");
    try {
      const result = await applyCoupon(ctx, coupon, {
        phone,
        ...base,
        deliveryMethod: args.deliveryMethod ?? "karbala",
      });
      return {
        valid: true,
        code: coupon.code,
        type: coupon.type,
        discount: result.discount,
        freeShipping: result.freeShipping,
      };
    } catch (error) {
      if (error instanceof ConvexError) {
        return { valid: false, message: String(error.data) };
      }
      throw error;
    }
  },
});

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

/** All coupons, newest first. */
export const list = query({
  args: {},
  handler: async (ctx): Promise<Doc<"coupons">[]> => {
    await requireCouponsAccess(ctx);
    const all = await ctx.db.query("coupons").collect();
    return all.sort((a, b) => b._creationTime - a._creationTime);
  },
});

/** Analytics: uses, discount given, revenue, active/expired counts. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireCouponsAccess(ctx);
    const all = await ctx.db.query("coupons").collect();
    const now = Date.now();

    let totalUses = 0;
    let totalDiscountGiven = 0;
    let revenueGenerated = 0;
    let active = 0;
    let expired = 0;
    for (const c of all) {
      totalUses += c.usageCount;
      totalDiscountGiven += c.totalDiscountGiven;
      revenueGenerated += c.revenueGenerated;
      if (!c.active) continue;
      if (c.expiresAt && now > c.expiresAt) expired += 1;
      else active += 1;
    }

    return {
      total: all.length,
      active,
      expired,
      totalUses,
      totalDiscountGiven,
      revenueGenerated,
    };
  },
});

/** Category + product pickers for the "applies to" rules. */
export const catalogRefs = query({
  args: {},
  handler: async (ctx) => {
    await requireCouponsAccess(ctx);
    const products = await ctx.db.query("products").take(500);
    const categories = [
      ...new Set(
        products
          .map((p) => p.category)
          .filter((c): c is string => !!c),
      ),
    ].sort((a, b) => a.localeCompare(b, "ar"));
    return {
      categories,
      products: products.map((p) => ({
        _id: p._id,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        category: p.category,
      })),
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Staff mutations                                                    */
/* ------------------------------------------------------------------ */

const couponFields = {
  code: v.string(),
  type: couponTypeValidator,
  description: v.optional(v.string()),
  discountValue: v.number(),
  startAt: v.optional(v.number()),
  expiresAt: v.optional(v.number()),
  maxUses: v.optional(v.number()),
  usesPerCustomer: v.optional(v.number()),
  minOrderAmount: v.optional(v.number()),
  maxDiscount: v.optional(v.number()),
  active: v.boolean(),
  appliesTo: couponAppliesToValidator,
  categoryIds: v.optional(v.array(v.string())),
  productIds: v.optional(v.array(v.id("products"))),
  customerLimit: couponCustomerLimitValidator,
};

/** Create a coupon (code must be unique). */
export const create = mutation({
  args: couponFields,
  handler: async (ctx, fields) => {
    await requireCouponsAccess(ctx);
    const sanitized = sanitizeFields(fields);

    const existing = await ctx.db
      .query("coupons")
      .withIndex("by_code", (q) => q.eq("code", sanitized.code))
      .first();
    if (existing) {
      throw new ConvexError("يوجد كوبون بهذا الرمز مسبقاً — اختر رمزاً آخر");
    }

    await ctx.db.insert("coupons", {
      ...sanitized,
      usageCount: 0,
      totalDiscountGiven: 0,
      revenueGenerated: 0,
    });
    return { ok: true };
  },
});

/** Update a coupon's editable fields (usage counters are never overwritten). */
export const update = mutation({
  args: { id: v.id("coupons"), ...couponFields },
  handler: async (ctx, { id, ...fields }) => {
    await requireCouponsAccess(ctx);
    const coupon = await ctx.db.get(id);
    if (!coupon) throw new ConvexError("الكوبون غير موجود");
    const sanitized = sanitizeFields(fields);

    const clash = await ctx.db
      .query("coupons")
      .withIndex("by_code", (q) => q.eq("code", sanitized.code))
      .first();
    if (clash && clash._id !== id) {
      throw new ConvexError("يوجد كوبون آخر بهذا الرمز");
    }

    await ctx.db.patch(id, sanitized);
    return { ok: true };
  },
});

/** Toggle a coupon between active and inactive. */
export const toggleActive = mutation({
  args: { id: v.id("coupons") },
  handler: async (ctx, { id }) => {
    await requireCouponsAccess(ctx);
    const coupon = await ctx.db.get(id);
    if (!coupon) throw new ConvexError("الكوبون غير موجود");
    await ctx.db.patch(id, { active: !coupon.active });
    return { ok: true, active: !coupon.active };
  },
});

/** Delete a coupon and all of its usage records. */
export const remove = mutation({
  args: { id: v.id("coupons") },
  handler: async (ctx, { id }) => {
    await requireCouponsAccess(ctx);
    const coupon = await ctx.db.get(id);
    if (!coupon) throw new ConvexError("الكوبون غير موجود");

    const usages = await ctx.db
      .query("couponUsages")
      .withIndex("by_coupon", (q) => q.eq("couponId", id))
      .collect();
    for (const usage of usages) {
      await ctx.db.delete(usage._id);
    }
    await ctx.db.delete(id);
    return { ok: true };
  },
});

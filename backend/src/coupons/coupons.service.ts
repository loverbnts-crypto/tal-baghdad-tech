/**
 * coupons/coupons.service.ts — coupons.
 *
 * validate() runs the EXACT same rules as the order create path
 * (applyCouponInTx in orders.service.ts) so the preview the customer sees
 * equals the discount applied at checkout — every rule server-side.
 */
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import { badRequest, conflict, notFound } from "../common/errors.js";

export type CouponType = "percentage" | "fixed" | "free_shipping";

export interface CouponApi {
  id: string;
  code: string;
  type: CouponType;
  description: string | null;
  discountValue: number;
  startAt: number | null;
  expiresAt: number | null;
  maxUses: number | null;
  usesPerCustomer: number | null;
  minOrderAmount: number | null;
  maxDiscount: number | null;
  active: boolean;
  appliesTo: string;
  categoryIds: unknown;
  productIds: unknown;
  customerLimit: string;
  usageCount: number;
  totalDiscountGiven: number;
  revenueGenerated: number;
}

export interface CouponsService {
  validatePreview(code: string, items: Array<{ productId: string; quantity: number }>, phone: string | null): Promise<{ valid: boolean; code?: string; type?: string; discount?: number; freeShipping?: boolean; message?: string }>;
  list(): Promise<CouponApi[]>;
  stats(): Promise<{ total: number; active: number; expired: number; totalUses: number; totalDiscountGiven: number; revenueGenerated: number }>;
  create(input: Record<string, unknown>): Promise<{ id: string }>;
  update(id: string, input: Record<string, unknown>): Promise<void>;
  toggleActive(id: string): Promise<{ active: boolean }>;
  remove(id: string): Promise<void>;
}

const ROW_SELECT = `id, code, type, description, discount_value, start_at, expires_at, max_uses, uses_per_customer,
  min_order_amount, max_discount, active, applies_to, category_ids, product_ids, customer_limit,
  usage_count, total_discount_given, revenue_generated`;

export function createCouponsService(db: Db): CouponsService {
  const row = (r: Record<string, unknown>): CouponApi => apiRows<CouponApi>([r])[0]!;

  const normalizeCode = (raw: string) => raw.trim().toUpperCase().replace(/\s+/g, "");

  const sanitize = (f: Record<string, unknown>) => {
    const code = normalizeCode(String(f.code));
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) throw badRequest("رمز الكوبون يجب أن يكون 3-20 حرفاً (حروف وأرقام فقط)", "coupon_code_invalid");
    const discountValue = Math.floor(Number(f.discountValue));
    if (!Number.isFinite(discountValue) || discountValue <= 0) throw badRequest("قيمة الخصم يجب أن تكون أكبر من صفر", "coupon_discount_invalid");
    const type = f.type as CouponType;
    if (type === "percentage" && discountValue > 100) throw badRequest("نسبة الخصم يجب ألا تتجاوز 100٪", "coupon_percent_invalid");
    const startAt = f.startAt === undefined || f.startAt === null ? null : Number(f.startAt);
    const expiresAt = f.expiresAt === undefined || f.expiresAt === null ? null : Number(f.expiresAt);
    if (startAt && expiresAt && startAt > expiresAt) throw badRequest("تاريخ البداية يجب أن يسبق تاريخ الانتهاء", "coupon_dates_invalid");
    return {
      code,
      type,
      description: f.description ? String(f.description).trim() || null : null,
      discountValue,
      startAt,
      expiresAt,
      maxUses: f.maxUses === undefined || f.maxUses === null ? null : Math.floor(Number(f.maxUses)),
      usesPerCustomer: f.usesPerCustomer === undefined || f.usesPerCustomer === null ? null : Math.floor(Number(f.usesPerCustomer)),
      minOrderAmount: f.minOrderAmount === undefined || f.minOrderAmount === null ? null : Math.floor(Number(f.minOrderAmount)),
      maxDiscount: f.maxDiscount === undefined || f.maxDiscount === null ? null : Math.floor(Number(f.maxDiscount)),
      active: Boolean(f.active),
      appliesTo: String(f.appliesTo ?? "all"),
      categoryIds: Array.isArray(f.categoryIds) ? f.categoryIds : [],
      productIds: Array.isArray(f.productIds) ? f.productIds : [],
      customerLimit: String(f.customerLimit ?? "everyone"),
    };
  };

  return {
    async validatePreview(code, items, phone) {
      const clean = normalizeCode(code);
      if (!clean) return { valid: false, message: "أدخل رمز الكوبون" };
      const rows = await db.query<Record<string, unknown>>(
        `SELECT ${ROW_SELECT} FROM coupons WHERE code = $1 AND deleted_at IS NULL`,
        [clean],
      );
      const coupon = rows[0] ? row(rows[0]) : null;
      if (!coupon) return { valid: false, message: "كوبون غير صحيح — تحقق من الرمز" };

      // Resolve items against products (server-side prices).
      try {
        let subtotal = 0;
        let discount = 0;
        const resolved: Array<{ productId: string; category: string | null; price: number; quantity: number }> = [];
        for (const line of items) {
          const p = await db.query<{ id: string; price: number; old_price: number | null; category: string | null }>(
            `SELECT id, price, old_price, category FROM products WHERE id = $1 AND deleted_at IS NULL AND is_available = true`,
            [line.productId],
          );
          const product = p[0];
          if (!product) throw badRequest("أحد المنتجات غير موجود", "product_not_found");
          subtotal += product.price * line.quantity;
          if (product.old_price !== null && product.old_price > product.price) discount += (product.old_price - product.price) * line.quantity;
          resolved.push({ productId: product.id, category: product.category, price: product.price, quantity: line.quantity });
        }

        // Apply rules (mirror of orders.applyCouponInTx).
        const now = Date.now();
        if (!coupon.active) return { valid: false, message: "هذا الكوبون غير مفعّل حالياً" };
        if (coupon.startAt !== null && now < coupon.startAt) return { valid: false, message: "هذا الكوبون سيبدأ العمل لاحقاً" };
        if (coupon.expiresAt !== null && now > coupon.expiresAt) return { valid: false, message: "انتهت صلاحية هذا الكوبون" };
        if (coupon.maxUses !== null && coupon.usageCount >= coupon.maxUses) return { valid: false, message: "تم استيفاء جميع استخدامات هذا الكوبون" };
        const net = Math.max(subtotal - discount, 0);
        if (coupon.minOrderAmount !== null && net < coupon.minOrderAmount) return { valid: false, message: `الحد الأدنى للطلب لاستخدام هذا الكوبون هو ${coupon.minOrderAmount.toLocaleString("en-US")} د.ع` };
        if (coupon.usesPerCustomer !== null && phone) {
          const used = await db.query<{ c: number }>(`SELECT count(*)::int AS c FROM coupon_usages WHERE coupon_id = $1 AND customer_phone = $2`, [coupon.id, phone]);
          if ((used[0]?.c ?? 0) >= coupon.usesPerCustomer) return { valid: false, message: "لقد استخدمت هذا الكوبون مسبقاً" };
        }

        let eligibleNet = net;
        if (coupon.appliesTo === "categories") {
          const cats = new Set((coupon.categoryIds as string[]) ?? []);
          eligibleNet = resolved.reduce((sum, it) => (it.category && cats.has(it.category) ? sum + it.price * it.quantity : sum), 0);
        } else if (coupon.appliesTo === "products") {
          const pids = new Set((coupon.productIds as string[]) ?? []);
          eligibleNet = resolved.reduce((sum, it) => (pids.has(it.productId) ? sum + it.price * it.quantity : sum), 0);
        }
        if (eligibleNet <= 0) return { valid: false, message: "هذا الكوبون لا ينطبق على منتجات سلتك الحالية" };

        if (coupon.type === "free_shipping") return { valid: true, code: coupon.code, type: coupon.type, discount: 0, freeShipping: true };
        if (coupon.type === "percentage") {
          let d = Math.round((eligibleNet * Math.min(Math.max(coupon.discountValue, 0), 100)) / 100);
          if (coupon.maxDiscount !== null) d = Math.min(d, coupon.maxDiscount);
          d = Math.min(d, eligibleNet);
          return { valid: true, code: coupon.code, type: coupon.type, discount: d, freeShipping: false };
        }
        return { valid: true, code: coupon.code, type: coupon.type, discount: Math.min(coupon.discountValue, eligibleNet), freeShipping: false };
      } catch (err) {
        return { valid: false, message: err instanceof Error ? err.message : "كوبون غير صالح" };
      }
    },

    async list() {
      const rows = await db.query<Record<string, unknown>>(`SELECT ${ROW_SELECT} FROM coupons WHERE deleted_at IS NULL ORDER BY created_at DESC`);
      return rows.map(row);
    },

    async stats() {
      const rows = await db.query<CouponApi>(`SELECT ${ROW_SELECT} FROM coupons WHERE deleted_at IS NULL`);
      const now = Date.now();
      let totalUses = 0;
      let totalDiscountGiven = 0;
      let revenueGenerated = 0;
      let active = 0;
      let expired = 0;
      for (const c of rows) {
        totalUses += c.usageCount;
        totalDiscountGiven += c.totalDiscountGiven;
        revenueGenerated += c.revenueGenerated;
        if (!c.active) continue;
        if (c.expiresAt !== null && now > c.expiresAt) expired += 1;
        else active += 1;
      }
      return { total: rows.length, active, expired, totalUses, totalDiscountGiven, revenueGenerated };
    },

    async create(input) {
      const s = sanitize(input);
      const existing = await db.query<{ id: string }>(`SELECT id FROM coupons WHERE code = $1`, [s.code]);
      if (existing[0]) throw conflict("يوجد كوبون بهذا الرمز مسبقاً — اختر رمزاً آخر", "coupon_code_exists");
      const rows = await db.query<{ id: string }>(
        `INSERT INTO coupons (code, type, description, discount_value, start_at, expires_at, max_uses,
                uses_per_customer, min_order_amount, max_discount, active, applies_to, category_ids, product_ids,
                customer_limit)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14::jsonb, $15)
         RETURNING id`,
        [s.code, s.type, s.description, s.discountValue, s.startAt, s.expiresAt, s.maxUses, s.usesPerCustomer, s.minOrderAmount, s.maxDiscount, s.active, s.appliesTo, JSON.stringify(s.categoryIds), JSON.stringify(s.productIds), s.customerLimit],
      );
      return { id: rows[0]!.id };
    },

    async update(id, input) {
      const s = sanitize(input);
      const existing = await db.query<{ id: string }>(`SELECT id FROM coupons WHERE id = $1 AND deleted_at IS NULL`, [id]);
      if (!existing[0]) throw notFound("الكوبون غير موجود", "coupon_not_found");
      const clash = await db.query<{ id: string }>(`SELECT id FROM coupons WHERE code = $1`, [s.code]);
      if (clash[0] && clash[0].id !== id) throw conflict("يوجد كوبون آخر بهذا الرمز", "coupon_code_exists");
      await db.query(
        `UPDATE coupons SET code = $2, type = $3, description = $4, discount_value = $5, start_at = $6, expires_at = $7,
                max_uses = $8, uses_per_customer = $9, min_order_amount = $10, max_discount = $11, active = $12,
                applies_to = $13, category_ids = $14::jsonb, product_ids = $15::jsonb, customer_limit = $16
         WHERE id = $1`,
        [id, s.code, s.type, s.description, s.discountValue, s.startAt, s.expiresAt, s.maxUses, s.usesPerCustomer, s.minOrderAmount, s.maxDiscount, s.active, s.appliesTo, JSON.stringify(s.categoryIds), JSON.stringify(s.productIds), s.customerLimit],
      );
    },

    async toggleActive(id) {
      const rows = await db.query<{ id: string; active: boolean }>(`UPDATE coupons SET active = NOT active WHERE id = $1 AND deleted_at IS NULL RETURNING id, active`, [id]);
      if (!rows[0]) throw notFound("الكوبون غير موجود", "coupon_not_found");
      return { active: rows[0].active };
    },

    async remove(id) {
      await db.query(`DELETE FROM coupon_usages WHERE coupon_id = $1`, [id]);
      const res = await db.query<{ id: string }>(`UPDATE coupons SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id`, [id]);
      if (!res[0]) throw notFound("الكوبون غير موجود", "coupon_not_found");
    },
  };
}

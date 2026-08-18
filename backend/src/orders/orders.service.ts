/**
 * orders/orders.service.ts — order lifecycle.
 *
 * Faithful mirror of src/convex/orders.ts + coupons.ts + customers.ts:
 *  - getOrderByNumber: an order is NEVER revealed by its (sequential,
 *    guessable) orderNumber alone — the caller must prove the exact phone
 *    used at checkout (normalized). Missing/blank/wrong phone → null.
 *  - createOrder: prices, stock, coupons, shipping and totals are all
 *    computed server-side inside ONE transaction; the client only sends
 *    product ids + quantities. Stock is decremented atomically, the order
 *    number is minted from the singleton counter (row-locked), a coupon is
 *    re-validated with the exact checkout rules, the customer profile is
 *    upserted, and rate limiting counts only already-persisted orders.
 */
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import { badRequest, notFound, tooManyRequests } from "../common/errors.js";
import { normalizeOrderPhone, isValidNormalizedPhone } from "../common/phones.js";
import { nextSequenceNumber } from "../common/numbers.js";
import type { PoolClient } from "pg";

// --- constants (mirror Convex) --------------------------------------------

export const DEFAULT_KARBALA_FEE = 3000;
export const DEFAULT_OTHER_FEE = 7000;
const ORDER_RATE_MAX_PER_WINDOW = 5;
const ORDER_RATE_WINDOW_MS = 60 * 60_000;
const VIP_SPEND_THRESHOLD = 500_000;
const VIP_ORDER_THRESHOLD = 5;
const DEFAULT_WARRANTY_MONTHS = 12;
const EXPIRING_SOON_DAYS = 30;

export type OrderStatus = "new" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled";
export type PaymentMethod = "cod" | "bank_transfer" | "zain_cash";
export type DeliveryMethod = "karbala" | "other";

// --- API shapes -----------------------------------------------------------

export interface OrderApi {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  statusHistory: Array<{ status: string; at: number }>;
  customer: {
    name: string;
    phone: string;
    altPhone: string | null;
    governorate: string;
    city: string;
    address: string;
    landmark: string | null;
    notes: string | null;
  };
  items: Array<{
    id: string;
    productId: string | null;
    nameAr: string;
    nameEn: string | null;
    price: number;
    oldPrice: number | null;
    quantity: number;
  }>;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  deliveryMethod: DeliveryMethod;
  estimatedDelivery: string;
  coupon: { code: string; type: string; discount: number } | null;
  createdAt: number;
}

export interface CreateOrderInput {
  customer: { name: string; phone: string; altPhone?: string; governorate: string; city: string; address: string; landmark?: string; notes?: string };
  items: Array<{ productId: string; quantity: number }>;
  paymentMethod: PaymentMethod;
  deliveryMethod: DeliveryMethod;
  couponCode?: string;
}

export interface OrdersService {
  getShippingSettings(): Promise<{ karbalaFee: number; otherFee: number }>;
  getOrderByNumber(orderNumber: string, phone: string): Promise<OrderApi | null>;
  myOrders(userId: string): Promise<OrderApi[]>;
  createOrder(input: CreateOrderInput, ctx: { userId: string | null; ip: string | null }): Promise<OrderApi>;
  list(opts: { search?: string; status?: OrderStatus; offset: number; limit: number }): Promise<{ rows: OrderApi[]; total: number }>;
  stats(): Promise<{ total: number; newCount: number; byStatus: Record<OrderStatus, number> }>;
  getById(id: string): Promise<OrderApi>;
  updateStatus(id: string, status: OrderStatus, actorUserId: string | null): Promise<{ ok: true; orderNumber: string; status: OrderStatus }>;
  updateShippingSettings(karbalaFee: number, otherFee: number): Promise<void>;
}

export function createOrdersService(db: Db): OrdersService {
  const getSettings = async () => {
    const rows = await db.query<{ karbala_fee: number; other_fee: number }>(`SELECT karbala_fee, other_fee FROM store_settings WHERE id = 1`);
    const s = rows[0];
    return { karbalaFee: s?.karbala_fee ?? DEFAULT_KARBALA_FEE, otherFee: s?.other_fee ?? DEFAULT_OTHER_FEE };
  };

  const compose = (o: OrderRow, items: OrderItemRow[], coupon: { code: string; type: string; discount: number } | null): OrderApi => ({
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    statusHistory: Array.isArray(o.status_history) ? o.status_history : [],
    customer: {
      name: o.customer_name,
      phone: o.customer_phone,
      altPhone: o.alt_phone,
      governorate: o.governorate,
      city: o.city,
      address: o.address,
      landmark: o.landmark,
      notes: o.notes,
    },
    items: items.map((i) => ({
      id: i.id,
      productId: i.product_id,
      nameAr: i.name_ar,
      nameEn: i.name_en,
      price: i.price,
      oldPrice: i.old_price,
      quantity: i.quantity,
    })),
    subtotal: o.subtotal,
    discount: o.discount,
    shippingFee: o.shipping_fee,
    total: o.total,
    paymentMethod: o.payment_method,
    deliveryMethod: o.delivery_method,
    estimatedDelivery: o.estimated_delivery,
    coupon,
    createdAt: o.created_at,
  });

  const loadOrder = async (where: string, params: unknown[]): Promise<OrderApi | null> => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT id, order_number, status, status_history, customer_name, customer_phone, alt_phone,
              governorate, city, address, landmark, notes, subtotal, discount, shipping_fee, total,
              payment_method, delivery_method, estimated_delivery, coupon_id, coupon_code, coupon_discount, created_at
       FROM orders WHERE ${where} AND deleted_at IS NULL`,
      params,
    );
    const o = apiRows<OrderRow>(rows)[0];
    if (!o) return null;
    const items = apiRows<OrderItemRow>(
      await db.query<Record<string, unknown>>(
        `SELECT id, product_id, name_ar, name_en, price, old_price, quantity FROM order_items WHERE order_id = $1 ORDER BY created_at`,
        [o.id],
      ),
    );
    const coupon = o.coupon_code ? { code: o.coupon_code, type: o.coupon_type ?? "fixed", discount: o.coupon_discount ?? 0 } : null;
    return compose(o, items, coupon);
  };

  return {
    async getShippingSettings() {
      return getSettings();
    },

    async getOrderByNumber(orderNumber, phone) {
      const num = orderNumber.trim().toUpperCase();
      if (!num) return null;
      const order = await loadOrder(`order_number = $1`, [num]);
      if (!order) return null;
      // Ownership proof: the EXACT phone used at checkout is required. A
      // missing/blank/wrong phone is treated exactly like "not found".
      const normalized = normalizeOrderPhone(phone);
      if (!normalized || order.customer.phone !== normalized) return null;
      return order;
    },

    async myOrders(userId) {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, order_number, status, status_history, customer_name, customer_phone, alt_phone,
                governorate, city, address, landmark, notes, subtotal, discount, shipping_fee, total,
                payment_method, delivery_method, estimated_delivery, coupon_id, coupon_code, coupon_discount, created_at
         FROM orders WHERE customer_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 100`,
        [userId],
      );
      const out: OrderApi[] = [];
      for (const r of apiRows<OrderRow>(rows)) {
        const items = apiRows<OrderItemRow>(
          await db.query<Record<string, unknown>>(
            `SELECT id, product_id, name_ar, name_en, price, old_price, quantity FROM order_items WHERE order_id = $1`,
            [r.id],
          ),
        );
        out.push(compose(r, items, r.coupon_code ? { code: r.coupon_code, type: r.coupon_type ?? "fixed", discount: r.coupon_discount ?? 0 } : null));
      }
      return out;
    },

    async createOrder(input, { userId, ip }) {
      const phone = normalizeOrderPhone(input.customer.phone);
      const name = input.customer.name.trim();
      if (!name) throw badRequest("يرجى إدخال الاسم الكامل", "name_required");
      if (!isValidNormalizedPhone(phone)) throw badRequest("يرجى إدخال رقم هاتف صحيح (مثال: 07701234567)", "phone_invalid");
      if (!input.customer.governorate.trim()) throw badRequest("يرجى اختيار المحافظة", "governorate_required");
      if (!input.customer.city.trim()) throw badRequest("يرجى إدخال المدينة أو القضاء", "city_required");
      if (!input.customer.address.trim()) throw badRequest("يرجى إدخال العنوان الكامل", "address_required");
      if (input.items.length === 0) throw badRequest("السلة فارغة", "empty_cart");
      for (const line of input.items) {
        if (!Number.isInteger(line.quantity) || line.quantity < 1) throw badRequest("كمية غير صالحة", "quantity_invalid");
      }

      return db.tx(async (client) => {
        // ---- rate limit: count ALREADY-PERSISTED orders in the window ----
        const rateKey = userId ?? phone;
        const rate = await client.query<{ c: number }>(
          `SELECT count(*)::int AS c FROM orders
           WHERE ${userId ? "customer_id = $1" : "customer_phone = $1"} AND created_at > now() - ($2 || ' milliseconds')::interval`,
          [rateKey, String(ORDER_RATE_WINDOW_MS)],
        );
        if ((rate.rows[0]?.c ?? 0) >= ORDER_RATE_MAX_PER_WINDOW) {
          throw tooManyRequests("وصلت إلى الحد الأقصى لعدد الطلبات خلال ساعة — حاول لاحقاً", "order_rate_limited");
        }

        const { karbalaFee, otherFee } = await getSettingsFromClient(client);

        // ---- resolve items server-side + decrement stock -----------------
        const items: Array<{ product_id: string; name_ar: string; name_en: string | null; price: number; old_price: number | null; quantity: number }> = [];
        let subtotal = 0;
        let discount = 0;
        for (const line of input.items) {
          const product = await client.query<{ id: string; name_ar: string; name_en: string | null; price: number; old_price: number | null; stock_quantity: number; is_available: boolean }>(
            `SELECT id, name_ar, name_en, price, old_price, stock_quantity, is_available FROM products WHERE id = $1 AND deleted_at IS NULL`,
            [line.productId],
          );
          const p = product.rows[0];
          if (!p) throw badRequest("أحد المنتجات غير موجود", "product_not_found");
          if (!p.is_available) throw badRequest(`المنتج "${p.name_ar}" غير متوفر حالياً`, "product_unavailable");
          if (p.stock_quantity < line.quantity) {
            throw badRequest(`المنتج "${p.name_ar}" متوفر بكمية ${p.stock_quantity} فقط`, "insufficient_stock");
          }
          subtotal += p.price * line.quantity;
          if (p.old_price !== null && p.old_price > p.price) discount += (p.old_price - p.price) * line.quantity;
          items.push({
            product_id: p.id,
            name_ar: p.name_ar,
            name_en: p.name_en,
            price: p.price,
            old_price: p.old_price,
            quantity: line.quantity,
          });
          await client.query(`UPDATE products SET stock_quantity = stock_quantity - $2 WHERE id = $1`, [p.id, line.quantity]);
        }

        const shippingFee = input.deliveryMethod === "karbala" ? karbalaFee : otherFee;
        const estimatedDelivery =
          input.deliveryMethod === "karbala" ? "خلال 24 ساعة (داخل كربلاء)" : "خلال 2 - 5 أيام عمل (بقية المحافظات)";

        // ---- coupon (server-side validation + discount) ------------------
        let couponDiscount = 0;
        let freeShipping = false;
        let couponSnap: { code: string; type: string; discount: number } | null = null;
        let couponId: string | null = null;
        if (input.couponCode?.trim()) {
          const code = normalizeCode(input.couponCode);
          const applied = await applyCouponInTx(client, code, {
            phone,
            subtotal,
            discount,
            shippingFee,
            deliveryMethod: input.deliveryMethod,
            items: items.map((i) => ({ product_id: i.product_id, price: i.price, quantity: i.quantity })),
          });
          couponDiscount = applied.discount;
          freeShipping = applied.freeShipping;
          couponSnap = { code, type: applied.type, discount: applied.discount };
          couponId = applied.couponId;
        }

        const finalShippingFee = freeShipping ? 0 : shippingFee;
        const total = subtotal - discount + finalShippingFee - couponDiscount;

        // ---- mint the sequential order number (row-locked) ---------------
        const orderNumber = `TB-${await nextSequenceNumber(client, "orders")}`;

        const inserted = await client.query<{ id: string }>(
          `INSERT INTO orders
             (order_number, status, status_history, customer_id, customer_name, customer_phone, alt_phone,
              governorate, city, address, landmark, notes, subtotal, discount, shipping_fee, total,
              payment_method, delivery_method, estimated_delivery, coupon_id, coupon_code, coupon_discount)
           VALUES ($1, 'new', $2::jsonb, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
           RETURNING id`,
          [
            orderNumber,
            JSON.stringify([{ status: "new", at: Date.now() }]),
            userId,
            name,
            phone,
            input.customer.altPhone?.trim() || null,
            input.customer.governorate.trim(),
            input.customer.city.trim(),
            input.customer.address.trim(),
            input.customer.landmark?.trim() || null,
            input.customer.notes?.trim() || null,
            subtotal,
            discount,
            finalShippingFee,
            total,
            input.paymentMethod,
            input.deliveryMethod,
            estimatedDelivery,
            couponId,
            couponSnap?.code ?? null,
            couponDiscount || null,
          ],
        );
        const orderId = inserted.rows[0]!.id;

        for (const item of items) {
          await client.query(
            `INSERT INTO order_items (order_id, product_id, name_ar, name_en, price, old_price, quantity)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [orderId, item.product_id, item.name_ar, item.name_en, item.price, item.old_price, item.quantity],
          );
        }

        // ---- coupon usage ledger (atomic with the order) -----------------
        if (couponSnap && couponId) {
          await client.query(
            `UPDATE coupons SET usage_count = usage_count + 1,
                    total_discount_given = total_discount_given + $2,
                    revenue_generated = revenue_generated + $3
             WHERE id = $1`,
            [couponId, couponDiscount, total],
          );
          await client.query(
            `INSERT INTO coupon_usages (coupon_id, code, customer_phone, order_id, discount, order_total)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [couponId, couponSnap.code, phone, orderId, couponDiscount, total],
          );
        }

        // ---- upsert the customer profile ---------------------------------
        await recomputeCustomerInTx(client, phone);

        return (await loadOrderInTx(client, orderId))!;
      });
    },

    async list({ search, status, offset, limit }) {
      const where: string[] = ["deleted_at IS NULL"];
      const params: unknown[] = [];
      if (status) {
        params.push(status);
        where.push(`status = $${params.length}`);
      }
      if (search) {
        const q = search.trim();
        params.push(`%${q}%`);
        where.push(`(order_number ILIKE $${params.length} OR customer_name ILIKE $${params.length} OR customer_phone ILIKE $${params.length})`);
      }
      params.push(limit, offset);
      const whereSql = where.join(" AND ");
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, order_number, status, status_history, customer_name, customer_phone, alt_phone,
                governorate, city, address, landmark, notes, subtotal, discount, shipping_fee, total,
                payment_method, delivery_method, estimated_delivery, coupon_id, coupon_code, coupon_discount, created_at
         FROM orders WHERE ${whereSql} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      const totalRows = await db.query<{ c: number }>(`SELECT count(*)::int AS c FROM orders WHERE ${whereSql}`, params.slice(0, -2));
      const out: OrderApi[] = [];
      for (const r of apiRows<OrderRow>(rows)) {
        const items = apiRows<OrderItemRow>(
          await db.query<Record<string, unknown>>(`SELECT id, product_id, name_ar, name_en, price, old_price, quantity FROM order_items WHERE order_id = $1`, [r.id]),
        );
        out.push(compose(r, items, r.coupon_code ? { code: r.coupon_code, type: r.coupon_type ?? "fixed", discount: r.coupon_discount ?? 0 } : null));
      }
      return { rows: out, total: totalRows[0]?.c ?? 0 };
    },

    async stats() {
      const rows = await db.query<{ status: OrderStatus; c: number }>(
        `SELECT status, count(*)::int AS c FROM orders WHERE deleted_at IS NULL GROUP BY status`,
      );
      const byStatus: Record<OrderStatus, number> = { new: 0, confirmed: 0, preparing: 0, shipped: 0, delivered: 0, cancelled: 0 };
      let total = 0;
      for (const r of rows) {
        byStatus[r.status] = r.c;
        total += r.c;
      }
      return { total, newCount: byStatus.new, byStatus };
    },

    async getById(id) {
      const order = await loadOrder(`id = $1`, [id]);
      if (!order) throw notFound("الطلب غير موجود", "order_not_found");
      return order;
    },

    async updateStatus(id, status, actorUserId) {
      return db.txWithActor(actorUserId, async (client) => {
        const res = await client.query<{ id: string; order_number: string; status: OrderStatus; status_history: unknown }>(
          `UPDATE orders SET status = $2 WHERE id = $1 AND deleted_at IS NULL
           RETURNING id, order_number, status, status_history`,
          [id, status],
        );
        const order = res.rows[0];
        if (!order) throw notFound("الطلب غير موجود", "order_not_found");

        const history = Array.isArray(order.status_history) ? order.status_history : [];
        const last = history[history.length - 1] as { status?: string } | undefined;
        if (!last || last.status !== status) {
          await client.query(`UPDATE orders SET status_history = $2::jsonb WHERE id = $1`, [
            id,
            JSON.stringify([...history, { status, at: Date.now() }]),
          ]);
        }

        const phoneRow = await client.query<{ customer_phone: string }>(`SELECT customer_phone FROM orders WHERE id = $1`, [id]);
        await recomputeCustomerInTx(client, phoneRow.rows[0]!.customer_phone);

        // Auto-generate a warranty certificate per product line item when the
        // order is delivered (idempotent per order).
        if (status === "delivered") {
          await generateWarrantiesForOrder(client, order.id, order.order_number);
        }
        return { ok: true as const, orderNumber: order.order_number, status };
      });
    },

    async updateShippingSettings(karbalaFee, otherFee) {
      if (karbalaFee < 0 || otherFee < 0) throw badRequest("لا يمكن أن تكون رسوم الشحن سالبة", "negative_fee");
      await db.query(
        `UPDATE store_settings SET karbala_fee = $1, other_fee = $2 WHERE id = 1`,
        [Math.round(karbalaFee), Math.round(otherFee)],
      );
    },
  };
}

// --- helpers --------------------------------------------------------------

interface OrderRow {
  id: string;
  order_number: string;
  status: OrderStatus;
  status_history: unknown;
  customer_name: string;
  customer_phone: string;
  alt_phone: string | null;
  governorate: string;
  city: string;
  address: string;
  landmark: string | null;
  notes: string | null;
  subtotal: number;
  discount: number;
  shipping_fee: number;
  total: number;
  payment_method: PaymentMethod;
  delivery_method: DeliveryMethod;
  estimated_delivery: string;
  coupon_id: string | null;
  coupon_code: string | null;
  coupon_type: string | null;
  coupon_discount: number | null;
  created_at: number;
}

interface OrderItemRow {
  id: string;
  product_id: string | null;
  name_ar: string;
  name_en: string | null;
  price: number;
  old_price: number | null;
  quantity: number;
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

async function getSettingsFromClient(client: PoolClient) {
  const rows = await client.query<{ karbala_fee: number; other_fee: number }>(`SELECT karbala_fee, other_fee FROM store_settings WHERE id = 1`);
  const s = rows.rows[0];
  return { karbalaFee: s?.karbala_fee ?? DEFAULT_KARBALA_FEE, otherFee: s?.other_fee ?? DEFAULT_OTHER_FEE };
}

async function loadOrderInTx(client: PoolClient, id: string): Promise<OrderApi | null> {
  const rows = await client.query<Record<string, unknown>>(
    `SELECT id, order_number, status, status_history, customer_name, customer_phone, alt_phone,
            governorate, city, address, landmark, notes, subtotal, discount, shipping_fee, total,
            payment_method, delivery_method, estimated_delivery, coupon_id, coupon_code, coupon_discount, created_at
     FROM orders WHERE id = $1`,
    [id],
  );
  const o = apiRows<OrderRow>(rows.rows)[0];
  if (!o) return null;
  const items = apiRows<OrderItemRow>(
    (await client.query<Record<string, unknown>>(
      `SELECT id, product_id, name_ar, name_en, price, old_price, quantity FROM order_items WHERE order_id = $1 ORDER BY created_at`,
      [id],
    )).rows,
  );
  return {
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    statusHistory: Array.isArray(o.status_history) ? o.status_history : [],
    customer: { name: o.customer_name, phone: o.customer_phone, altPhone: o.alt_phone, governorate: o.governorate, city: o.city, address: o.address, landmark: o.landmark, notes: o.notes },
    items: items.map((i) => ({ id: i.id, productId: i.product_id, nameAr: i.name_ar, nameEn: i.name_en, price: i.price, oldPrice: i.old_price, quantity: i.quantity })),
    subtotal: o.subtotal,
    discount: o.discount,
    shippingFee: o.shipping_fee,
    total: o.total,
    paymentMethod: o.payment_method,
    deliveryMethod: o.delivery_method,
    estimatedDelivery: o.estimated_delivery,
    coupon: o.coupon_code ? { code: o.coupon_code, type: o.coupon_type ?? "fixed", discount: o.coupon_discount ?? 0 } : null,
    createdAt: o.created_at,
  };
}

/** Coupon application — mirrors src/convex/coupons.ts applyCoupon(). */
async function applyCouponInTx(
  client: PoolClient,
  code: string,
  input: { phone: string; subtotal: number; discount: number; shippingFee: number; deliveryMethod: DeliveryMethod; items: Array<{ product_id: string; price: number; quantity: number }> },
): Promise<{ couponId: string; code: string; type: string; discount: number; freeShipping: boolean }> {
  const rows = await client.query<{ id: string; code: string; type: string; discount_value: number; start_at: number | null; expires_at: number | null; max_uses: number | null; uses_per_customer: number | null; min_order_amount: number | null; max_discount: number | null; active: boolean; applies_to: string; category_ids: unknown; product_ids: unknown; customer_limit: string; usage_count: number }>(
    `SELECT id, code, type, discount_value, start_at, expires_at, max_uses, uses_per_customer,
            min_order_amount, max_discount, active, applies_to, category_ids, product_ids, customer_limit, usage_count
     FROM coupons WHERE code = $1 AND deleted_at IS NULL`,
    [code],
  );
  const coupon = rows.rows[0];
  if (!coupon) throw badRequest("كوبون غير صحيح — تحقق من الرمز", "coupon_invalid");

  const now = Date.now();
  if (!coupon.active) throw badRequest("هذا الكوبون غير مفعّل حالياً", "coupon_inactive");
  if (coupon.start_at !== null && now < coupon.start_at) throw badRequest("هذا الكوبون سيبدأ العمل لاحقاً", "coupon_not_started");
  if (coupon.expires_at !== null && now > coupon.expires_at) throw badRequest("انتهت صلاحية هذا الكوبون", "coupon_expired");
  if (coupon.max_uses !== null && coupon.usage_count >= coupon.max_uses) throw badRequest("تم استيفاء جميع استخدامات هذا الكوبون", "coupon_max_uses");

  const net = Math.max(input.subtotal - input.discount, 0);
  if (coupon.min_order_amount !== null && net < coupon.min_order_amount) {
    throw badRequest(`الحد الأدنى للطلب لاستخدام هذا الكوبون هو ${coupon.min_order_amount.toLocaleString("en-US")} د.ع`, "coupon_min_order");
  }

  // Per-customer usage limit.
  if (coupon.uses_per_customer !== null) {
    const used = await client.query<{ c: number }>(
      `SELECT count(*)::int AS c FROM coupon_usages WHERE coupon_id = $1 AND customer_phone = $2`,
      [coupon.id, input.phone],
    );
    if ((used.rows[0]?.c ?? 0) >= coupon.uses_per_customer) throw badRequest("لقد استخدمت هذا الكوبون مسبقاً", "coupon_used");
  }

  // Customer segment limit.
  if (coupon.customer_limit !== "everyone") {
    const cust = await client.query<{ order_count: number; tier: string }>(
      `SELECT order_count, tier FROM customers WHERE phone = $1 AND deleted_at IS NULL`,
      [input.phone],
    );
    const c = cust.rows[0];
    if (coupon.customer_limit === "first_order" && c && c.order_count > 0) throw badRequest("هذا الكوبون مخصص للطلب الأول فقط", "coupon_segment");
    if (coupon.customer_limit === "returning" && (!c || c.order_count < 2)) throw badRequest("هذا الكوبون مخصص للعملاء العائدين فقط", "coupon_segment");
    if (coupon.customer_limit === "vip" && (!c || c.tier !== "vip")) throw badRequest("هذا الكوبون مخصص لعملاء VIP فقط", "coupon_segment");
  }

  // Applies-to eligibility.
  let eligibleNet = net;
  if (coupon.applies_to === "categories") {
    const cats = new Set<string>((coupon.category_ids as string[]) ?? []);
    const productRows = await client.query<{ id: string; category: string | null }>(
      `SELECT id, category FROM products WHERE id = ANY($1::uuid[])`,
      [input.items.map((i) => i.product_id)],
    );
    const catById = new Map(productRows.rows.map((r) => [r.id, r.category]));
    eligibleNet = input.items.reduce((sum, it) => {
      const category = catById.get(it.product_id) ?? undefined;
      return category && cats.has(category) ? sum + it.price * it.quantity : sum;
    }, 0);
  } else if (coupon.applies_to === "products") {
    const pids = new Set<string>((coupon.product_ids as string[]) ?? []);
    eligibleNet = input.items.reduce((sum, it) => (pids.has(it.product_id) ? sum + it.price * it.quantity : sum), 0);
  }
  if (eligibleNet <= 0) throw badRequest("هذا الكوبون لا ينطبق على منتجات سلتك الحالية", "coupon_not_applicable");

  if (coupon.type === "free_shipping") return { couponId: coupon.id, code: coupon.code, type: coupon.type, discount: 0, freeShipping: true };
  if (coupon.type === "percentage") {
    let discount = Math.round((eligibleNet * Math.min(Math.max(coupon.discount_value, 0), 100)) / 100);
    if (coupon.max_discount !== null) discount = Math.min(discount, coupon.max_discount);
    discount = Math.min(discount, eligibleNet);
    return { couponId: coupon.id, code: coupon.code, type: coupon.type, discount, freeShipping: false };
  }
  return { couponId: coupon.id, code: coupon.code, type: coupon.type, discount: Math.min(coupon.discount_value, eligibleNet), freeShipping: false };
}

/** Rebuild the customer profile from live order history (mirrors customers.ts). */
async function recomputeCustomerInTx(client: PoolClient, phoneRaw: string): Promise<void> {
  const phone = normalizeOrderPhone(phoneRaw);
  const orders = await client.query<{ status: string; total: number; created_at: number; name: string; alt_phone: string | null; governorate: string; city: string; address: string; landmark: string | null }>(
    `SELECT status, total, created_at, customer_name AS name, alt_phone, governorate, city, address, landmark
     FROM orders WHERE customer_phone = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
    [phone],
  );
  const all = orders.rows;
  const orderCount = all.length;
  const completedOrders = all.filter((o) => o.status === "delivered").length;
  const totalSpent = all.filter((o) => o.status === "delivered").reduce((s, o) => s + o.total, 0);
  const firstOrderDate = all.length ? Math.min(...all.map((o) => o.created_at)) : Date.now();
  const lastOrderDate = all.length ? all[0]!.created_at : Date.now();
  const tier = computeTier(orderCount, completedOrders, totalSpent);
  const latest = all[0];

  const exists = await client.query<{ id: string }>(`SELECT id FROM customers WHERE phone = $1`, [phone]);
  if (exists.rows[0]) {
    await client.query(
      `UPDATE customers SET name = $2, alt_phone = $3, governorate = $4, city = $5, address = $6, landmark = $7,
              order_count = $8, completed_orders = $9, total_spent = $10, first_order_at = to_timestamp($11::double precision / 1000),
              last_order_at = to_timestamp($12::double precision / 1000), tier = $13
       WHERE id = $1`,
      [exists.rows[0].id, latest?.name ?? "", latest?.alt_phone ?? null, latest?.governorate ?? null, latest?.city ?? null, latest?.address ?? null, latest?.landmark ?? null, orderCount, completedOrders, totalSpent, firstOrderDate, lastOrderDate, tier],
    );
  } else {
    const customerNumber = await nextSequenceNumber(client, "customers");
    await client.query(
      `INSERT INTO customers (customer_number, phone, name, alt_phone, governorate, city, address, landmark,
              order_count, completed_orders, total_spent, first_order_at, last_order_at, tier)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, to_timestamp($12::double precision / 1000), to_timestamp($13::double precision / 1000), $14)`,
      [customerNumber, phone, latest?.name ?? "", latest?.alt_phone ?? null, latest?.governorate ?? null, latest?.city ?? null, latest?.address ?? null, latest?.landmark ?? null, orderCount, completedOrders, totalSpent, firstOrderDate, lastOrderDate, tier],
    );
  }
}

function computeTier(orderCount: number, completedOrders: number, totalSpent: number): "new" | "returning" | "vip" {
  if (totalSpent >= VIP_SPEND_THRESHOLD || completedOrders >= VIP_ORDER_THRESHOLD) return "vip";
  if (orderCount >= 2) return "returning";
  return "new";
}

/** Generate one warranty certificate per line item (idempotent per order). */
async function generateWarrantiesForOrder(client: PoolClient, orderId: string, orderNumber: string): Promise<{ generated: number; skipped: number }> {
  const existing = await client.query<{ id: string }>(`SELECT id FROM warranties WHERE order_id = $1 LIMIT 1`, [orderId]);
  if (existing.rows[0]) return { generated: 0, skipped: 1 };

  const order = await client.query<{ customer_name: string; customer_phone: string }>(
    `SELECT customer_name, customer_phone FROM orders WHERE id = $1`,
    [orderId],
  );
  const o = order.rows[0];
  if (!o) return { generated: 0, skipped: 0 };

  const items = await client.query<{ product_id: string; name_ar: string }>(
    `SELECT product_id, name_ar FROM order_items WHERE order_id = $1`,
    [orderId],
  );

  const terms =
    "يشمل الضمان عيوب التصنيع وقطع الغيار وفق شروط الشركة المصنعة. لا يشمل الضمان الكسر، الأضرار الناتجة عن سوء الاستخدام، دخول الماء، أو فتح الجهاز خارج مراكز الصيانة المعتمدة. يبدأ سريان الضمان من تاريخ الاستلام.";

  let generated = 0;
  for (const item of items.rows) {
    const product = item.product_id
      ? (await client.query<{ name_ar: string; warranty_months: number | null }>(`SELECT name_ar, warranty_months FROM products WHERE id = $1`, [item.product_id])).rows[0]
      : undefined;
    const months = product?.warranty_months ?? DEFAULT_WARRANTY_MONTHS;
    const warrantyNumber = `TB-WRN-${await nextSequenceNumber(client, "warranties")}`;
    await client.query(
      `INSERT INTO warranties
         (warranty_number, order_id, order_number, invoice_number, product_id, product_name, customer_name, customer_phone,
          purchase_date, warranty_start_date, warranty_end_date, warranty_months, status, terms, timeline)
       VALUES ($1, $2, $3, $3, $4, $5, $6, $7, now(), now(), now() + ($8 || ' months')::interval, $8, 'active', $9, $10::jsonb)`,
      [warrantyNumber, orderId, orderNumber, item.product_id, product?.name_ar ?? item.name_ar, o.customer_name, o.customer_phone, months, terms, JSON.stringify([{ status: "activated", at: Date.now() }])],
    );
    generated += 1;
  }
  return { generated, skipped: 0 };
}

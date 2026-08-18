/**
 * products/products.service.ts — catalog reads/writes.
 *
 * Public: list + get (available products only).
 * Staff: create/update/delete (soft delete). Prices and stock are validated
 * server-side; money is bigint (IQD), never floats.
 */
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import { badRequest, notFound } from "../common/errors.js";

export interface ProductRow {
  id: string;
  name_ar: string;
  name_en: string | null;
  brand: string | null;
  category: string | null;
  condition: string | null;
  sku: string | null;
  price: number;
  old_price: number | null;
  stock_quantity: number;
  low_stock_threshold: number | null;
  warranty: string | null;
  warranty_months: number | null;
  description: string | null;
  specs: unknown;
  features: unknown;
  featured: boolean;
  is_available: boolean;
}

export interface ProductsService {
  list(opts: { search?: string; category?: string; featured?: boolean; offset: number; limit: number }): Promise<{ rows: ProductRow[]; total: number }>;
  getById(id: string): Promise<ProductRow | null>;
  create(input: Record<string, unknown>): Promise<ProductRow>;
  update(id: string, input: Record<string, unknown>): Promise<ProductRow>;
  remove(id: string): Promise<void>;
}

const SAFE_UPDATE_KEYS = [
  "name_ar", "name_en", "brand", "category", "condition", "sku", "barcode",
  "price", "old_price", "stock_quantity", "low_stock_threshold", "warranty",
  "warranty_months", "description", "specs", "features", "featured", "is_available",
] as const;

export function createProductsService(db: Db): ProductsService {
  const productRow = (r: Record<string, unknown>): ProductRow => apiRows<ProductRow>([r])[0]!;

  const baseSelect = `
    SELECT id, name_ar, name_en, brand, category, condition, sku, price, old_price,
           stock_quantity, low_stock_threshold, warranty, warranty_months, description,
           specs, features, featured, is_available
    FROM products`;

  return {
    async list({ search, category, featured, offset, limit }) {
      const where: string[] = ["deleted_at IS NULL", "is_available = true"];
      const params: unknown[] = [];
      if (category) {
        params.push(category);
        where.push(`category = $${params.length}`);
      }
      if (featured !== undefined) {
        params.push(featured);
        where.push(`featured = $${params.length}`);
      }
      if (search) {
        params.push(`%${search}%`);
        where.push(`(name_ar ILIKE $${params.length} OR name_en ILIKE $${params.length})`);
      }
      params.push(limit, offset);
      const whereSql = where.join(" AND ");
      const rows = await db.query<Record<string, unknown>>(
        `${baseSelect} WHERE ${whereSql} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      const totalRows = await db.query<{ c: number }>(
        `SELECT count(*)::int AS c FROM products WHERE ${whereSql}`,
        params.slice(0, params.length - 2),
      );
      return { rows: rows.map(productRow), total: totalRows[0]?.c ?? 0 };
    },

    async getById(id) {
      const rows = await db.query<Record<string, unknown>>(
        `${baseSelect} WHERE id = $1 AND deleted_at IS NULL AND is_available = true`,
        [id],
      );
      return rows[0] ? productRow(rows[0]) : null;
    },

    async create(input) {
      const nameAr = typeof input.name_ar === "string" ? input.name_ar.trim() : "";
      if (!nameAr) throw badRequest("يرجى إدخال اسم المنتج", "product_name_required");
      const price = Math.floor(Number(input.price));
      if (!Number.isFinite(price) || price < 0) throw badRequest("سعر غير صالح", "product_price_invalid");
      const stock = Math.floor(Number(input.stock_quantity ?? 0));
      if (!Number.isFinite(stock) || stock < 0) throw badRequest("كمية مخزون غير صالحة", "product_stock_invalid");

      const rows = await db.query<Record<string, unknown>>(
        `INSERT INTO products
           (name_ar, name_en, brand, category, condition, sku, price, old_price,
            stock_quantity, warranty, warranty_months, description, specs, features,
            featured, is_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14::jsonb, $15, $16)
         RETURNING *`,
        [
          nameAr,
          nullableStr(input.name_en),
          nullableStr(input.brand),
          nullableStr(input.category),
          nullableStr(input.condition),
          nullableStr(input.sku),
          price,
          input.old_price === undefined || input.old_price === null ? null : Math.floor(Number(input.old_price)),
          stock,
          nullableStr(input.warranty),
          input.warranty_months === undefined || input.warranty_months === null ? null : Math.floor(Number(input.warranty_months)),
          nullableStr(input.description),
          JSON.stringify(Array.isArray(input.specs) ? input.specs : []),
          JSON.stringify(Array.isArray(input.features) ? input.features : []),
          Boolean(input.featured),
          input.is_available === undefined ? true : Boolean(input.is_available),
        ],
      );
      return productRow(rows[0]!);
    },

    async update(id, input) {
      const existing = await db.query<Record<string, unknown>>(`SELECT id FROM products WHERE id = $1 AND deleted_at IS NULL`, [id]);
      if (!existing[0]) throw notFound("المنتج غير موجود", "product_not_found");

      const sets: string[] = [];
      const params: unknown[] = [];
      for (const key of SAFE_UPDATE_KEYS) {
        if (!(key in input)) continue;
        const value = input[key];
        params.push(serializeUpdateValue(key, value));
        sets.push(`${key} = $${params.length}`);
      }
      if (sets.length === 0) throw badRequest("لا توجد حقول للتحديث", "nothing_to_update");
      params.push(id);
      const rows = await db.query<Record<string, unknown>>(
        `${baseSelect.replace("FROM products", "FROM products")} WHERE id = $${params.length} AND deleted_at IS NULL
         RETURNING *`,
        [],
      );
      // NOTE: dynamic SET with a whitelisted key list — values are always
      // parameterized; keys cannot be influenced by the client.
      const dynamic = `UPDATE products SET ${sets.join(", ")} WHERE id = $${params.length} AND deleted_at IS NULL`;
      const updated = await db.query<Record<string, unknown>>(`${dynamic} RETURNING *`, params);
      return productRow(updated[0]!);
    },

    async remove(id) {
      const res = await db.query<{ id: string }>(
        `UPDATE products SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
        [id],
      );
      if (!res[0]) throw notFound("المنتج غير موجود", "product_not_found");
    },
  };
}

function nullableStr(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

function serializeUpdateValue(key: string, value: unknown): unknown {
  if (key === "specs" || key === "features") return JSON.stringify(Array.isArray(value) ? value : []);
  if (key === "featured" || key === "is_available") return Boolean(value);
  if (key === "price" || key === "old_price" || key === "stock_quantity" || key === "low_stock_threshold" || key === "warranty_months") {
    if (value === null || value === undefined) return null;
    return Math.floor(Number(value));
  }
  return nullableStr(value);
}

import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { hasSectionAccess, isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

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

/** Throws unless the caller may manage the products section (Super Admin / Admin). */
async function requireProductsAccess(ctx: Ctx) {
  const authed = await requireStaffAccess(ctx);
  if (!hasSectionAccess(authed.user.role, "products")) {
    throw new ConvexError("غير مصرح — صلاحية المنتجات غير متاحة لدورك");
  }
  return authed;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

function stockStatusOf(
  product: Pick<Doc<"products">, "stockQuantity" | "lowStockThreshold">,
): StockStatus {
  const qty = product.stockQuantity ?? 0;
  if (qty <= 0) return "out_of_stock";
  if (qty <= (product.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD)) {
    return "low_stock";
  }
  return "in_stock";
}

/** Deterministic, collision-resistant auto SKU: TB-<CATEGORY>-<6 hex chars>. */
function generateSku(category?: string): string {
  const tag = (category ?? "PRD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 12)
    .toUpperCase();
  const rand = Math.random().toString(16).slice(2, 8).toUpperCase();
  return `TB-${tag || "PRD"}-${rand}`;
}

/** Resolve storage ids to { storageId, url } pairs, dropping any missing files. */
async function resolveImages(ctx: MutationCtx, storageIds: string[]) {
  const images: Doc<"products">["images"] = [];
  for (const storageId of storageIds) {
    const url = await ctx.storage.getUrl(storageId);
    if (url) images.push({ storageId, url });
  }
  return images;
}

function cleanStrings(values?: string[]): string[] | undefined {
  const cleaned = (values ?? []).map((s) => s.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : undefined;
}

const sortValidator = v.union(
  v.literal("newest"),
  v.literal("oldest"),
  v.literal("price_asc"),
  v.literal("price_desc"),
  v.literal("stock_asc"),
  v.literal("stock_desc"),
);
const stockStatusValidator = v.union(
  v.literal("in_stock"),
  v.literal("low_stock"),
  v.literal("out_of_stock"),
);

/* ------------------------------------------------------------------ */
/*  Queries                                                            */
/* ------------------------------------------------------------------ */

/** Staff only: every product (filtered/sorted) plus distinct categories & brands. */
export const list = query({
  args: {
    search: v.optional(v.string()),
    category: v.optional(v.string()),
    brand: v.optional(v.string()),
    stockStatus: v.optional(stockStatusValidator),
    featured: v.optional(v.boolean()),
    sort: v.optional(sortValidator),
  },
  handler: async (ctx, args) => {
    await requireProductsAccess(ctx);

    const all = await ctx.db.query("products").take(500);
    const q = (args.search ?? "").trim().toLowerCase();

    let products = all.filter((p) => {
      if (q) {
        const hay = `${p.nameAr} ${p.nameEn ?? ""} ${p.brand ?? ""} ${
          p.sku ?? ""
        } ${p.category ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (args.category && p.category !== args.category) return false;
      if (args.brand && p.brand !== args.brand) return false;
      if (
        args.stockStatus &&
        stockStatusOf(p) !== args.stockStatus
      ) {
        return false;
      }
      if (args.featured !== undefined && (p.featured ?? false) !== args.featured) {
        return false;
      }
      return true;
    });

    const sort = args.sort ?? "newest";
    products = [...products].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return a._creationTime - b._creationTime;
        case "price_asc":
          return a.price - b.price;
        case "price_desc":
          return b.price - a.price;
        case "stock_asc":
          return (a.stockQuantity ?? 0) - (b.stockQuantity ?? 0);
        case "stock_desc":
          return (b.stockQuantity ?? 0) - (a.stockQuantity ?? 0);
        case "newest":
        default:
          return b._creationTime - a._creationTime;
      }
    });

    const categories = [
      ...new Set(
        all
          .map((p) => p.category)
          .filter((c): c is string => !!c),
      ),
    ].sort((a, b) => a.localeCompare(b, "ar"));
    const brands = [
      ...new Set(all.map((p) => p.brand).filter((b): b is string => !!b)),
    ].sort((a, b) => a.localeCompare(b, "ar"));

    return { products, categories, brands };
  },
});

/** Staff only: a single product by id. */
export const get = query({
  args: { id: v.id("products") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const product = await ctx.db.get(id);
    if (!product) throw new ConvexError("المنتج غير موجود");
    return product;
  },
});

/** Any staff role: lightweight inventory counters for the dashboard overview. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);
    const all = await ctx.db.query("products").take(500);
    let lowStock = 0;
    let outOfStock = 0;
    let featured = 0;
    for (const p of all) {
      const status = stockStatusOf(p);
      if (status === "low_stock") lowStock += 1;
      if (status === "out_of_stock") outOfStock += 1;
      if (p.featured) featured += 1;
    }
    return {
      total: all.length,
      lowStock,
      outOfStock,
      featured,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Public storefront queries (no auth — read-only, reactive)          */
/* ------------------------------------------------------------------ */

/** Public: every available product plus per-category counts for the
 *  storefront. Only products that aren't hidden (isAvailable !== false)
 *  are exposed; stock-aware fields travel along so the UI can show the
 *  correct availability status. Reactive: admin edits appear instantly. */
export const publicList = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("products").take(500);
    const available = all
      .filter((p) => p.isAvailable !== false)
      .sort((a, b) => b._creationTime - a._creationTime);

    const counts = new Map<string, number>();
    for (const p of available) {
      const cat = p.category?.trim();
      if (cat) counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    const categories = [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return { products: available, categories };
  },
});

/* ------------------------------------------------------------------ */
/*  Mutations                                                          */
/* ------------------------------------------------------------------ */

/** Products access only: a URL the browser can upload an image file to. */
export const generateUploadUrl = mutation({
  handler: async (ctx) => {
    await requireProductsAccess(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

const productFields = {
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
  brand: v.optional(v.string()),
  category: v.optional(v.string()),
  condition: v.optional(v.string()),
  sku: v.optional(v.string()),
  barcode: v.optional(v.string()),
  price: v.number(),
  oldPrice: v.optional(v.number()),
  stockQuantity: v.number(),
  lowStockThreshold: v.optional(v.number()),
  warranty: v.optional(v.string()),
  description: v.optional(v.string()),
  specs: v.optional(v.array(v.string())),
  features: v.optional(v.array(v.string())),
  featured: v.optional(v.boolean()),
  isAvailable: v.optional(v.boolean()),
};

/** Products access only: create a product and persist it immediately. */
export const create = mutation({
  args: {
    ...productFields,
    storageIds: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await requireProductsAccess(ctx);

    const { storageIds, ...fields } = args;
    const images = await resolveImages(ctx, storageIds ?? []);
    const sku = fields.sku?.trim() || generateSku(fields.category);

    return await ctx.db.insert("products", {
      nameAr: fields.nameAr.trim(),
      nameEn: fields.nameEn?.trim() || undefined,
      brand: fields.brand?.trim() || undefined,
      category: fields.category?.trim() || undefined,
      condition: fields.condition?.trim() || undefined,
      sku,
      barcode: fields.barcode?.trim() || undefined,
      price: fields.price,
      oldPrice: fields.oldPrice,
      stockQuantity: fields.stockQuantity,
      lowStockThreshold:
        fields.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
      warranty: fields.warranty?.trim() || undefined,
      description: fields.description?.trim() || undefined,
      specs: cleanStrings(fields.specs),
      features: cleanStrings(fields.features),
      images,
      featured: fields.featured ?? false,
      isAvailable: fields.isAvailable ?? true,
    });
  },
});

/** Products access only: update every field and replace the image set. */
export const update = mutation({
  args: {
    id: v.id("products"),
    ...productFields,
    storageIds: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await requireProductsAccess(ctx);

    const { id, storageIds, ...fields } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new ConvexError("المنتج غير موجود");

    // Delete storage files for images that were removed by the user.
    const newIds = new Set(storageIds ?? []);
    for (const img of existing.images ?? []) {
      if (!newIds.has(img.storageId)) {
        await ctx.storage.delete(img.storageId).catch(() => {
          // Non-fatal: orphaned files are cleaned up eventually.
        });
      }
    }

    const images = await resolveImages(ctx, storageIds ?? []);

    await ctx.db.patch(id, {
      nameAr: fields.nameAr.trim(),
      nameEn: fields.nameEn?.trim() || undefined,
      brand: fields.brand?.trim() || undefined,
      category: fields.category?.trim() || undefined,
      condition: fields.condition?.trim() || undefined,
      // Never wipe a previously generated SKU with an empty input.
      sku: fields.sku?.trim() || existing.sku,
      barcode: fields.barcode?.trim() || undefined,
      price: fields.price,
      oldPrice: fields.oldPrice,
      stockQuantity: fields.stockQuantity,
      lowStockThreshold:
        fields.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
      warranty: fields.warranty?.trim() || undefined,
      description: fields.description?.trim() || undefined,
      specs: cleanStrings(fields.specs),
      features: cleanStrings(fields.features),
      images,
      featured: fields.featured ?? false,
      isAvailable: fields.isAvailable ?? true,
    });

    return { ok: true };
  },
});

/** Products access only: delete a product and all of its stored images. */
export const remove = mutation({
  args: { id: v.id("products") },
  handler: async (ctx, { id }) => {
    await requireProductsAccess(ctx);
    const product = await ctx.db.get(id);
    if (!product) throw new ConvexError("المنتج غير موجود");

    for (const img of product.images ?? []) {
      await ctx.storage.delete(img.storageId).catch(() => {
        // Non-fatal: orphaned files are cleaned up eventually.
      });
    }
    await ctx.db.delete(id);
    return { ok: true };
  },
});

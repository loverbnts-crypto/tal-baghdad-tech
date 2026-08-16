import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { hasSectionAccess, isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import { storeSectionConfigValidator } from "./schema";
import {
  CMS_DEFAULTS,
  CMS_SECTION_KEYS,
  POLICY_KEYS,
  POLICY_META,
  type CmsContent,
  type PolicyKey,
} from "./cmsDefaults";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

/* ------------------------------------------------------------------ */
/*  Authorization guards                                              */
/* ------------------------------------------------------------------ */

/** Throws unless the caller may manage website content (Super Admin / Admin)
 *  and is not suspended. */
async function requireCmsAccess(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (!user || !isStaffRole(user.role) || isStaffSuspended(user)) {
    throw new ConvexError("غير مصرح — هذه المنطقة للمشرفين فقط");
  }
  if (!hasSectionAccess(user.role, "cms")) {
    throw new ConvexError("غير مصرح — صلاحية إدارة المحتوى غير متاحة لدورك");
  }
  return { userId, user };
}

/* ------------------------------------------------------------------ */
/*  Image helpers                                                      */
/* ------------------------------------------------------------------ */

/** Resolve any { storageId } refs found anywhere inside a value to
 *  { storageId, url } so the stored document is always display-ready. */
async function resolveImageRefs(ctx: MutationCtx, value: unknown): Promise<unknown> {
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) out.push(await resolveImageRefs(ctx, item));
    return out;
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.storageId === "string" && "storageId" in obj) {
      if (typeof obj.url === "string" && obj.url.length > 0) return { ...obj };
      const url = await ctx.storage.getUrl(obj.storageId);
      if (url) return { storageId: obj.storageId, url };
      return { storageId: obj.storageId };
    }
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(obj)) {
      out[k] = await resolveImageRefs(ctx, val);
    }
    return out;
  }
  return value;
}

/** Collect every storage id referenced inside a value. */
function collectStorageIds(value: unknown, acc: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectStorageIds(item, acc);
    return;
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.storageId === "string") acc.add(obj.storageId);
    for (const val of Object.values(obj)) collectStorageIds(val, acc);
  }
}

/** Delete storage files that existed before but are no longer referenced. */
async function cleanupRemovedImages(
  ctx: MutationCtx,
  oldValue: unknown,
  newValue: unknown,
): Promise<void> {
  const oldIds = new Set<string>();
  const newIds = new Set<string>();
  collectStorageIds(oldValue, oldIds);
  collectStorageIds(newValue, newIds);
  for (const id of oldIds) {
    if (!newIds.has(id)) {
      await ctx.storage.delete(id).catch(() => {
        // Non-fatal: orphaned files are cleaned up eventually.
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Safety helpers for the public queries                              */
/* ------------------------------------------------------------------ */

/** Fresh copy of the built-in defaults — never a shared mutable object. */
function cloneDefaults(): CmsContent {
  return JSON.parse(JSON.stringify(CMS_DEFAULTS)) as CmsContent;
}

/** Strip browser-local `blob:` URLs from any CMS value. A blob URL only
 *  exists inside the browser tab that created it — it can never be served
 *  to other visitors, so it must never reach the public site or the DB. */
function sanitizeBlobUrls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeBlobUrls);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(obj)) {
      out[k] =
        typeof val === "string" && val.startsWith("blob:")
          ? ""
          : sanitizeBlobUrls(val);
    }
    return out;
  }
  return value;
}

/* ------------------------------------------------------------------ */
/*  Public queries (no auth — the customer website reads these)        */
/* ------------------------------------------------------------------ */

/** Every editable section, stored values merged over the defaults. The
 *  public site subscribes to this single query, so admin edits appear
 *  instantly and reactively.
 *
 *  NEVER throws: if the cmsContent table is missing or empty (fresh
 *  deployment, wiped database, …) the built-in defaults are returned, so
 *  the homepage always renders. Stored blob: URLs are scrubbed on read. */
export const publicContent = query({
  args: {},
  handler: async (ctx): Promise<CmsContent> => {
    try {
      const docs = await ctx.db.query("cmsContent").collect();
      const stored = new Map(
        docs.map((d) => [d.key, sanitizeBlobUrls(d.value)]),
      );
      const out = cloneDefaults() as unknown as Record<string, unknown>;
      for (const key of CMS_SECTION_KEYS) {
        const value = stored.get(key);
        if (value !== undefined) out[key] = value;
      }
      return out as unknown as CmsContent;
    } catch {
      return cloneDefaults();
    }
  },
});

/** Homepage banners that are active AND inside their scheduling window,
 *  sorted by display order. Safe fallback: an empty list. */
export const publicBanners = query({
  args: {},
  handler: async (ctx) => {
    try {
      const now = Date.now();
      const all = await ctx.db.query("cmsBanners").collect();
      return all
        .filter(
          (b) =>
            b.active &&
            (!b.startAt || now >= b.startAt) &&
            (!b.endAt || now <= b.endAt),
        )
        .sort((a, b) => a.order - b.order);
    } catch {
      return [];
    }
  },
});

/** A single policy page (privacy / terms / return / shipping). Safe
 *  fallback: the built-in default text for the requested key. */
export const publicPolicy = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    try {
      const doc = await ctx.db
        .query("cmsPolicies")
        .withIndex("by_key", (q) => q.eq("key", key))
        .first();
      if (doc) return doc;
    } catch {
      // fall through to the built-in default below
    }
    const meta = POLICY_META[key as PolicyKey];
    return {
      key,
      title: meta?.title ?? key,
      content: meta?.defaultContent ?? "",
    };
  },
});

/** Rails for the homepage: newest, best sellers and offers, derived from
 *  real order + product data (cancelled orders excluded). Safe fallback:
 *  three empty rails. */
export const publicRails = query({
  args: {},
  handler: async (ctx) => {
    const empty = { newest: [], bestSellers: [], offers: [] };
    try {
      const products = await ctx.db.query("products").take(500);
      const available = products.filter((p) => p.isAvailable !== false);

      const newest = [...available]
        .sort((a, b) => b._creationTime - a._creationTime)
        .slice(0, 4);

      const offers = available
        .filter((p) => (p.oldPrice ?? 0) > p.price)
        .sort(
          (a, b) =>
            (b.oldPrice ?? b.price) - b.price - ((a.oldPrice ?? a.price) - a.price),
        )
        .slice(0, 4);

      const sold = new Map<string, number>();
      // Only the most recent orders are scanned — plenty to rank best sellers
      // while keeping the landing-page query cheap as the store grows.
      const orders = await ctx.db.query("orders").order("desc").take(300);
      for (const order of orders) {
        if (order.status === "cancelled") continue;
        for (const item of order.items) {
          sold.set(item.productId, (sold.get(item.productId) ?? 0) + item.quantity);
        }
      }
      let bestSellers = [...available]
        .sort((a, b) => (sold.get(b._id) ?? 0) - (sold.get(a._id) ?? 0))
        .slice(0, 4);
      // Fallback when there is no sales data yet: newest products.
      if (bestSellers.every((p) => (sold.get(p._id) ?? 0) === 0)) {
        bestSellers = newest;
      }

      return { newest, bestSellers, offers };
    } catch {
      return empty;
    }
  },
});

/** The homepage store-section configs, ordered by their display order.
 *  Safe fallback: an empty list (the storefront merges its built-in
 *  defaults on top). */
export const publicStoreSections = query({
  args: {},
  handler: async (ctx) => {
    try {
      return await ctx.db.query("storeSections").withIndex("by_order").collect();
    } catch {
      return [];
    }
  },
});

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

/** All banners (including inactive / off-schedule) for the admin editor. */
export const listBanners = query({
  args: {},
  handler: async (ctx): Promise<Doc<"cmsBanners">[]> => {
    await requireCmsAccess(ctx);
    const all = await ctx.db.query("cmsBanners").collect();
    return all.sort((a, b) => a.order - b.order);
  },
});

/** All policy pages, seeded with defaults for any not yet customized. */
export const listPolicies = query({
  args: {},
  handler: async (ctx) => {
    await requireCmsAccess(ctx);
    const docs = await ctx.db.query("cmsPolicies").collect();
    const stored = new Map(docs.map((d) => [d.key, d]));
    return POLICY_KEYS.map((key) => {
      const doc = stored.get(key);
      const meta = POLICY_META[key];
      return {
        key,
        title: doc?.title ?? meta.title,
        content: doc?.content ?? meta.defaultContent,
      };
    });
  },
});

/** Staff only: the ordered store-section configs for the admin editor. */
export const listStoreSections = query({
  args: {},
  handler: async (ctx): Promise<Doc<"storeSections">[]> => {
    await requireCmsAccess(ctx);
    return await ctx.db.query("storeSections").withIndex("by_order").collect();
  },
});

/* ------------------------------------------------------------------ */
/*  Mutations                                                          */
/* ------------------------------------------------------------------ */

/** A URL the browser can upload a CMS image file to (hero, logo, banners…). */
export const generateUploadUrl = mutation({
  handler: async (ctx) => {
    await requireCmsAccess(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Save (upsert) one editable website section. The whole section value is
 *  replaced, images resolved, blob: URLs discarded, and orphaned storage
 *  files cleaned up. */
export const updateSection = mutation({
  args: { key: v.string(), value: v.any() },
  handler: async (ctx, { key, value }) => {
    await requireCmsAccess(ctx);
    if (!(CMS_SECTION_KEYS as readonly string[]).includes(key)) {
      throw new ConvexError("قسم غير معروف");
    }
    const existing = await ctx.db
      .query("cmsContent")
      .withIndex("by_key", (q) => q.eq("key", key))
      .first();
    const nextValue = await resolveImageRefs(ctx, sanitizeBlobUrls(value));
    if (existing) {
      await cleanupRemovedImages(ctx, existing.value, nextValue);
      await ctx.db.patch(existing._id, {
        value: nextValue,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("cmsContent", {
        key,
        value: nextValue,
        updatedAt: Date.now(),
      });
    }
    return { ok: true };
  },
});

/** Create or update a homepage banner. */
export const saveBanner = mutation({
  args: {
    id: v.optional(v.id("cmsBanners")),
    title: v.string(),
    subtitle: v.optional(v.string()),
    imageStorageId: v.optional(v.string()),
    link: v.optional(v.string()),
    active: v.boolean(),
    startAt: v.optional(v.number()),
    endAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireCmsAccess(ctx);
    const { id, imageStorageId, title, subtitle, link, active, startAt, endAt } =
      args;

    let image: { storageId: string; url: string } | undefined;
    if (imageStorageId) {
      const url = await ctx.storage.getUrl(imageStorageId);
      if (url) image = { storageId: imageStorageId, url };
    }

    if (id) {
      const existing = await ctx.db.get(id);
      if (!existing) throw new ConvexError("البنر غير موجود");
      if (existing.image && existing.image.storageId !== imageStorageId) {
        await ctx.storage.delete(existing.image.storageId).catch(() => {});
      }
      await ctx.db.patch(id, {
        title: title.trim(),
        subtitle: subtitle?.trim() || undefined,
        image,
        link: link?.trim() || undefined,
        active,
        startAt,
        endAt,
      });
    } else {
      const all = await ctx.db.query("cmsBanners").collect();
      const order =
        all.length > 0 ? Math.max(...all.map((b) => b.order)) + 1 : 0;
      await ctx.db.insert("cmsBanners", {
        title: title.trim(),
        subtitle: subtitle?.trim() || undefined,
        image,
        link: link?.trim() || undefined,
        active,
        startAt,
        endAt,
        order,
      });
    }
    return { ok: true };
  },
});

/** Delete a banner and its stored image. */
export const deleteBanner = mutation({
  args: { id: v.id("cmsBanners") },
  handler: async (ctx, { id }) => {
    await requireCmsAccess(ctx);
    const banner = await ctx.db.get(id);
    if (!banner) throw new ConvexError("البنر غير موجود");
    if (banner.image) {
      await ctx.storage.delete(banner.image.storageId).catch(() => {});
    }
    await ctx.db.delete(id);
    return { ok: true };
  },
});

/** Reorder banners — ids in the desired display order. */
export const reorderBanners = mutation({
  args: { ids: v.array(v.id("cmsBanners")) },
  handler: async (ctx, { ids }) => {
    await requireCmsAccess(ctx);
    for (let i = 0; i < ids.length; i++) {
      await ctx.db.patch(ids[i], { order: i });
    }
    return { ok: true };
  },
});

/** Upsert one policy page. */
export const savePolicy = mutation({
  args: {
    key: v.string(),
    title: v.string(),
    content: v.string(),
  },
  handler: async (ctx, { key, title, content }) => {
    await requireCmsAccess(ctx);
    if (!(POLICY_KEYS as readonly string[]).includes(key)) {
      throw new ConvexError("سياسة غير معروفة");
    }
    const existing = await ctx.db
      .query("cmsPolicies")
      .withIndex("by_key", (q) => q.eq("key", key))
      .first();
    const next = { title: title.trim(), content: content.trim() };
    if (existing) {
      await ctx.db.patch(existing._id, next);
    } else {
      await ctx.db.insert("cmsPolicies", { key, ...next });
    }
    return { ok: true };
  },
});

/** Staff only: replace the whole ordered store-section list. Order in the
 *  submitted array is the display order on the homepage (index 0 = first). */
export const saveStoreSections = mutation({
  args: { sections: v.array(storeSectionConfigValidator) },
  handler: async (ctx, { sections }) => {
    await requireCmsAccess(ctx);

    const existing = await ctx.db.query("storeSections").collect();
    for (const doc of existing) {
      await ctx.db.delete(doc._id);
    }

    const now = Date.now();
    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      await ctx.db.insert("storeSections", {
        ...s,
        order: i,
        updatedAt: now,
      });
    }
    return { ok: true };
  },
});

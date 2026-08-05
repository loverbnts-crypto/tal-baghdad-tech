import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";

interface WishlistEntry {
  productId: Id<"products">;
  addedAt: number;
  product: Doc<"products">;
}

/**
 * Customer wishlist — one row per (user, product).
 *
 * Everything requires a signed-in user so favorites stay personal and sync
 * across devices after login. Deleted products are skipped (never shown), and
 * the UI reacts instantly because every read is a reactive Convex query.
 */

/** Signed-in customer only: the user's wishlist joined with live product
 *  docs (newest first). Products that were deleted are silently skipped. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return { items: [] };

    const rows = await ctx.db
      .query("wishlistItems")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(200);

    const items: WishlistEntry[] = [];
    for (const row of rows) {
      const product = await ctx.db.get(row.productId);
      if (!product) continue; // product was deleted — don't show it
      items.push({ productId: row.productId, addedAt: row.addedAt, product });
    }
    return { items };
  },
});

/** Signed-in customer only: add the product to the wishlist, or remove it if
 *  it is already there. Returns whether it ended up added. */
export const toggle = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");

    const product = await ctx.db.get(productId);
    if (!product) throw new ConvexError("المنتج غير موجود");

    const existing = await ctx.db
      .query("wishlistItems")
      .withIndex("by_user_product", (q) =>
        q.eq("userId", userId).eq("productId", productId),
      )
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
      return { added: false };
    }
    await ctx.db.insert("wishlistItems", {
      userId,
      productId,
      addedAt: Date.now(),
    });
    return { added: true };
  },
});

/** Signed-in customer only: remove a product from the wishlist (no-op when
 *  it is not saved). */
export const remove = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");

    const existing = await ctx.db
      .query("wishlistItems")
      .withIndex("by_user_product", (q) =>
        q.eq("userId", userId).eq("productId", productId),
      )
      .first();

    if (existing) await ctx.db.delete(existing._id);
    return { ok: true };
  },
});

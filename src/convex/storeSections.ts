import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { hasSectionAccess, isStaffRole } from "./roles";
import { storeSectionConfigValidator, storeSectionFields } from "./schema";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

/* ------------------------------------------------------------------ */
/*  Authorization guard                                              */
/* ------------------------------------------------------------------ */

/** Throws unless the caller may manage website content (Super Admin / Admin). */
async function requireCmsAccess(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (!user || !isStaffRole(user.role)) {
    throw new ConvexError("غير مصرح — هذه المنطقة للمشرفين فقط");
  }
  if (!hasSectionAccess(user.role, "cms")) {
    throw new ConvexError("غير مصرح — صلاحية إدارة المحتوى غير متاحة لدورك");
  }
  return { userId, user };
}

/* ------------------------------------------------------------------ */
/*  Public query (no auth — the homepage reads these)                  */
/* ------------------------------------------------------------------ */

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

/* Re-export the field map so the frontend can derive the same shape. */
export type { StoreSectionKey } from "./schema";
export type { StoreSectionConfigDoc } from "./schema";
export { storeSectionFields };

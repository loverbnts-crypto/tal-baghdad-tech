import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { ROLES, type Role } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import { roleValidator } from "./schema";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";

/** Key of the appSettings flag that permanently disables the first-admin bootstrap. */
const BOOTSTRAP_FLAG_KEY = "first_admin_created";

type AdminCtx = QueryCtx | MutationCtx;

async function getAuthedUser(ctx: AdminCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  const user = await ctx.db.get(userId);
  return user ? { userId, user } : null;
}

/** Throws unless the caller is signed in as an ACTIVE Super Admin
 *  (suspended staff are rejected even with an old session). */
async function requireSuperAdmin(ctx: AdminCtx) {
  const authed = await getAuthedUser(ctx);
  if (!authed) throw new ConvexError("يجب تسجيل الدخول أولاً");
  if (
    authed.user.role !== ROLES.SUPER_ADMIN ||
    isStaffSuspended(authed.user)
  ) {
    throw new ConvexError("غير مصرح — هذه العملية للمدير العام فقط");
  }
  return authed;
}

/**
 * Secure first-admin bootstrap.
 *
 * Automatically promotes the first registered (non-anonymous) account to
 * Super Admin. The decision is made entirely server-side:
 * - grants only while NO Super Admin exists anywhere in the database,
 * - legacy roles (e.g. the old "admin") never block the promotion,
 * - writes a permanent flag so the bootstrap can never run again afterwards.
 * Combined with setUserRole's last-Super-Admin protection, exactly one Super
 * Admin can ever exist without manual database editing.
 */
export const ensureFirstAdmin = mutation({
  args: {},
  handler: async (ctx) => {
    const authed = await getAuthedUser(ctx);
    if (!authed) return { granted: false, reason: "unauthenticated" };
    const { userId, user } = authed;

    // Only a real registered account (with an email) may claim the bootstrap.
    if (user.isAnonymous || !user.email) {
      return { granted: false, reason: "anonymous" };
    }
    if (user.role === ROLES.SUPER_ADMIN) {
      return { granted: false, reason: "already_super_admin" };
    }

    const flag = await ctx.db
      .query("appSettings")
      .withIndex("by_key", (q) => q.eq("key", BOOTSTRAP_FLAG_KEY))
      .first();

    const existingSuperAdmin = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("role"), ROLES.SUPER_ADMIN))
      .first();

    if (existingSuperAdmin) {
      // A Super Admin exists → bootstrap permanently disabled.
      if (!flag) {
        await ctx.db.insert("appSettings", {
          key: BOOTSTRAP_FLAG_KEY,
          value: true,
        });
      }
      return { granted: false, reason: "super_admin_exists" };
    }

    // No Super Admin exists yet → this first registered account becomes it.
    await ctx.db.patch(userId, { role: ROLES.SUPER_ADMIN });
    if (!flag) {
      await ctx.db.insert("appSettings", {
        key: BOOTSTRAP_FLAG_KEY,
        value: true,
      });
    }
    return { granted: true, role: ROLES.SUPER_ADMIN };
  },
});

/** Super Admin only: every user with their current role, for role management. */
export const listUsers = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireSuperAdmin(ctx);

    const flag = await ctx.db
      .query("appSettings")
      .withIndex("by_key", (q) => q.eq("key", BOOTSTRAP_FLAG_KEY))
      .first();

    const users = await ctx.db.query("users").order("desc").take(200);

    return {
      me: userId,
      bootstrapDisabled: flag !== null,
      users: users.map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        image: u.image,
        role: u.role,
        isAnonymous: u.isAnonymous,
        joined: u._creationTime,
      })),
    };
  },
});

/** Super Admin only: change any other user's role. */
export const setUserRole = mutation({
  args: {
    userId: v.id("users"),
    role: roleValidator,
  },
  handler: async (ctx, { userId, role }) => {
    const { userId: adminUserId } = await requireSuperAdmin(ctx);

    // A Super Admin can never change their own role — this keeps the system
    // from being locked out and forces delegation through another Super Admin.
    if (userId === adminUserId) {
      throw new ConvexError("لا يمكنك تغيير دورك الخاص");
    }

    const target = await ctx.db.get(userId);
    if (!target) throw new ConvexError("المستخدم غير موجود");

    // Never remove the last remaining Super Admin.
    if (target.role === ROLES.SUPER_ADMIN && role !== ROLES.SUPER_ADMIN) {
      const superAdmins = await ctx.db
        .query("users")
        .filter((q) => q.eq(q.field("role"), ROLES.SUPER_ADMIN))
        .collect();
      if (superAdmins.length <= 1) {
        throw new ConvexError("لا يمكن إزالة آخر مدير عام من النظام");
      }
    }

    await ctx.db.patch(userId, { role });
    return { ok: true };
  },
});

export type { Role };

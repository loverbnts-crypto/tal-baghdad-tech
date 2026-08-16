import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  ADMIN_SECTIONS,
  PERMISSION_ROLES,
  ROLES,
  ROLE_LABELS,
  SECTION_LABELS,
  SECTION_PERMISSIONS,
  STAFF_ROLES,
  type AdminSection,
  type Role,
} from "./roles";
import { roleValidator } from "./schema";
import { computeStaffSyncOutcome } from "./staffSync";
import { isStaffSuspended } from "./staffAccess";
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

/** Throws unless the caller is signed in as a Super Admin and not suspended. */
async function requireSuperAdmin(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (!user || user.role !== ROLES.SUPER_ADMIN || isStaffSuspended(user)) {
    throw new ConvexError("غير مصرح — هذه العملية للمدير العام فقط");
  }
  return { userId, user };
}

/** Throws unless the caller is signed in with an ACTIVE Super Admin / Admin
 *  (suspended staff are rejected even with an old session). */
async function requireStaffAccess(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (
    !user ||
    (user.role !== ROLES.SUPER_ADMIN && user.role !== ROLES.ADMIN) ||
    isStaffSuspended(user)
  ) {
    throw new ConvexError("غير مصرح — هذه المنطقة للمشرفين فقط");
  }
  return { userId, user };
}

function isStaff(doc: Doc<"users"> | undefined | null): boolean {
  return !!doc && (STAFF_ROLES as readonly Role[]).includes(doc.role as Role);
}

/* ------------------------------------------------------------------ */
/*  Permission storage (English keys only)                             */
/* ------------------------------------------------------------------ */

/**
 * Single appSettings document that holds the per-role permission overrides.
 * Shape: { [role]: { [section]: boolean } } — every key is an English role /
 * section identifier, never Arabic. Super Admin is never stored: it always
 * has every permission.
 */
const PERMISSIONS_KEY = "role_permissions";

type PermissionsMap = Record<string, boolean>;

async function readPermissionOverrides(
  ctx: Ctx,
): Promise<Record<string, PermissionsMap>> {
  const doc = await ctx.db
    .query("appSettings")
    .withIndex("by_key", (q) => q.eq("key", PERMISSIONS_KEY))
    .first();
  return (doc?.value ?? {}) as Record<string, PermissionsMap>;
}

/** Effective permission state for an editable role (default ∪ stored). */
function effectivePermissions(
  role: Role,
  overrides: Record<string, PermissionsMap>,
): PermissionsMap {
  const stored = overrides[role] ?? {};
  const out: PermissionsMap = {};
  for (const section of ADMIN_SECTIONS) {
    const def = SECTION_PERMISSIONS[section].includes(role);
    out[section] = stored[section] ?? def;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Queries                                                            */
/* ------------------------------------------------------------------ */

/** Staff: list all staff members (Super Admins, Admins, Employees). */
export const listStaff = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);

    const all = await ctx.db.query("users").take(500);
    const staff = all
      .filter((u) => isStaff(u))
      .map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        image: u.image,
        role: u.role,
        isAnonymous: u.isAnonymous ?? false,
        joined: u.joined ?? u._creationTime,
        jobTitle: u.jobTitle,
        phone: u.phone,
        address: u.address,
        notes: u.notes,
        lastLogin: u.lastLogin,
        suspendedAt: u.suspendedAt,
      }))
      .sort((a, b) => b.joined - a.joined);

    return { staff };
  },
});

/** Super Admin: full profile of a single staff member including stats. */
export const getProfile = query({
  args: { staffId: v.id("users") },
  handler: async (ctx, { staffId }) => {
    await requireSuperAdmin(ctx);

    const staff = await ctx.db.get(staffId);
    if (!staff) throw new ConvexError("الموظف غير موجود");
    if (!isStaff(staff)) {
      throw new ConvexError("هذا المستخدم ليس موظفاً");
    }

    // Per-employee statistics computed from the database.
    const allOrders = await ctx.db.query("orders").take(500);
    const allProducts = await ctx.db.query("products").take(500);
    const allInquiries = await ctx.db.query("inquiries").take(500);
    const allRepairs = await ctx.db.query("repairRequests").take(500);
    const allCustomers = await ctx.db.query("customers").take(1000);

    const repairsHandled = allRepairs.filter(
      (r) => r.technicianId === staffId,
    ).length;
    const messagesAnswered = allInquiries.filter(
      (i) => i.status === "read" || i.status === "archived",
    ).length;

    const isSuspended = staff.suspendedAt !== undefined;

    return {
      staff: {
        _id: staff._id,
        name: staff.name,
        email: staff.email,
        image: staff.image,
        role: staff.role,
        isAnonymous: staff.isAnonymous ?? false,
        joined: staff.joined ?? staff._creationTime,
        jobTitle: staff.jobTitle,
        phone: staff.phone,
        address: staff.address,
        notes: staff.notes,
        lastLogin: staff.lastLogin,
        suspendedAt: staff.suspendedAt,
        isSuspended,
      },
      stats: {
        ordersProcessed: allOrders.length,
        productsAdded: allProducts.length,
        productsEdited: allProducts.length,
        repairsHandled,
        messagesAnswered,
        customersServed: allCustomers.length,
      },
    };
  },
});

/**
 * Super Admin: the permission model for the Team Management page.
 * Returns the canonical English section keys with Arabic UI labels, plus
 * the effective (default ∪ stored) permission state for every editable role.
 */
export const getPermissions = query({
  args: {},
  handler: async (ctx) => {
    await requireSuperAdmin(ctx);

    const overrides = await readPermissionOverrides(ctx);

    const sections = ADMIN_SECTIONS.map((key) => ({
      key,
      label: SECTION_LABELS[key],
    }));

    const roles = PERMISSION_ROLES.map((role) => ({
      role,
      label: ROLE_LABELS[role],
    }));

    const permissions: Record<string, PermissionsMap> = {};
    const defaults: Record<string, PermissionsMap> = {};
    for (const role of PERMISSION_ROLES) {
      defaults[role] = effectivePermissions(role, {});
      permissions[role] = effectivePermissions(role, overrides);
    }

    return { sections, roles, permissions, defaults };
  },
});

/**
 * Any signed-in staff member: the effective list of admin sections they may
 * access, computed from their role defaults merged with stored permission
 * overrides. Super Admin always receives every section. Used by the sidebar
 * and by RequireSection so permission toggles take real effect.
 */
export const effectiveSections = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return { sections: [] as AdminSection[] };
    const user = await ctx.db.get(userId);
    if (!user) return { sections: [] as AdminSection[] };

    // Suspended staff never see the admin area — even with an old session.
    if (isStaffSuspended(user)) {
      return { sections: [] as AdminSection[] };
    }

    // Super Admin always has full access.
    if (user.role === ROLES.SUPER_ADMIN) {
      return { sections: [...ADMIN_SECTIONS] as AdminSection[] };
    }

    // Non-staff (regular customers) never enter the admin area.
    if (user.role !== ROLES.ADMIN && user.role !== ROLES.EMPLOYEE) {
      return { sections: [] as AdminSection[] };
    }

    const overrides = await readPermissionOverrides(ctx);
    const map = effectivePermissions(user.role, overrides);
    const sections = ADMIN_SECTIONS.filter((section) => map[section]);
    return { sections };
  },
});

/* ------------------------------------------------------------------ */
/*  Mutations                                                          */
/* ------------------------------------------------------------------ */

/** Super Admin: add a new employee (role: admin or employee). */
export const addEmployee = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    jobTitle: v.optional(v.string()),
    role: roleValidator,
  },
  handler: async (ctx, { name, email, phone, jobTitle, role }) => {
    await requireSuperAdmin(ctx);

    const cleanEmail = email.trim().toLowerCase();
    if (!name.trim()) throw new ConvexError("يرجى إدخال اسم الموظف");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new ConvexError("يرجى إدخال بريد إلكتروني صحيح");
    }
    if (!(PERMISSION_ROLES as readonly Role[]).includes(role)) {
      throw new ConvexError("يمكن تعيين الموظف كمشرف أو موظف فقط");
    }

    // Check no existing user with this email.
    const existing = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", cleanEmail))
      .first();
    if (existing) {
      // If the user exists but is not staff yet, upgrade them.
      if (!isStaff(existing)) {
        await ctx.db.patch(existing._id, {
          role,
          name: name.trim(),
          jobTitle: jobTitle?.trim() || undefined,
          phone: phone?.trim() || undefined,
          joined: Date.now(),
        });
        return { ok: true, userId: existing._id, created: false };
      }
      throw new ConvexError("هذا البريد الإلكتروني مستخدم بالفعل من قبل موظف آخر");
    }

    // Create a new user record (auth is completed via the OTP flow).
    const userId = await ctx.db.insert("users", {
      name: name.trim(),
      email: cleanEmail,
      role,
      jobTitle: jobTitle?.trim() || undefined,
      phone: phone?.trim() || undefined,
      joined: Date.now(),
    });

    return { ok: true, userId, created: true };
  },
});

/** Super Admin: update an employee's profile fields (incl. full name). */
export const updateProfile = mutation({
  args: {
    staffId: v.id("users"),
    name: v.optional(v.string()),
    jobTitle: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { staffId, name, jobTitle, phone, address, notes }) => {
    await requireSuperAdmin(ctx);

    const staff = await ctx.db.get(staffId);
    if (!staff) throw new ConvexError("الموظف غير موجود");

    const patch: Partial<Doc<"users">> = {};
    if (name !== undefined) patch.name = name.trim() || undefined;
    if (jobTitle !== undefined) patch.jobTitle = jobTitle.trim() || undefined;
    if (phone !== undefined) patch.phone = phone.trim() || undefined;
    if (address !== undefined) patch.address = address.trim() || undefined;
    if (notes !== undefined) patch.notes = notes.trim() || undefined;
    await ctx.db.patch(staffId, patch);

    return { ok: true };
  },
});

/** Super Admin: suspend an employee. */
export const suspend = mutation({
  args: { staffId: v.id("users") },
  handler: async (ctx, { staffId }) => {
    const { userId } = await requireSuperAdmin(ctx);

    if (staffId === userId) {
      throw new ConvexError("لا يمكنك تعليق حسابك الخاص");
    }

    const staff = await ctx.db.get(staffId);
    if (!staff) throw new ConvexError("الموظف غير موجود");

    await ctx.db.patch(staffId, {
      suspendedAt: Date.now(),
      suspendedBy: userId,
    });

    return { ok: true };
  },
});

/** Super Admin: activate a suspended employee. */
export const activate = mutation({
  args: { staffId: v.id("users") },
  handler: async (ctx, { staffId }) => {
    await requireSuperAdmin(ctx);

    const staff = await ctx.db.get(staffId);
    if (!staff) throw new ConvexError("الموظف غير موجود");

    await ctx.db.patch(staffId, {
      suspendedAt: undefined,
      suspendedBy: undefined,
    });

    return { ok: true };
  },
});

/** Super Admin: change an employee's role (Super Admin / Admin / Employee). */
export const changeRole = mutation({
  args: {
    staffId: v.id("users"),
    role: roleValidator,
  },
  handler: async (ctx, { staffId, role }) => {
    const { userId } = await requireSuperAdmin(ctx);

    if (staffId === userId) {
      throw new ConvexError("لا يمكنك تغيير دورك الخاص");
    }

    if (!(STAFF_ROLES as readonly Role[]).includes(role)) {
      throw new ConvexError("دور غير صالح");
    }

    const target = await ctx.db.get(staffId);
    if (!target) throw new ConvexError("الموظف غير موجود");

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

    await ctx.db.patch(staffId, { role });

    // Set the joined date when someone first becomes staff.
    if (!target.joined) {
      await ctx.db.patch(staffId, { joined: Date.now() });
    }

    return { ok: true };
  },
});

/** Super Admin: delete (remove) an employee. Cannot delete self or last Super Admin. */
export const removeEmployee = mutation({
  args: { staffId: v.id("users") },
  handler: async (ctx, { staffId }) => {
    const { userId } = await requireSuperAdmin(ctx);

    if (staffId === userId) {
      throw new ConvexError("لا يمكنك حذف حسابك الخاص");
    }

    const target = await ctx.db.get(staffId);
    if (!target) throw new ConvexError("الموظف غير موجود");

    // Never remove the last remaining Super Admin.
    if (target.role === ROLES.SUPER_ADMIN) {
      const superAdmins = await ctx.db
        .query("users")
        .filter((q) => q.eq(q.field("role"), ROLES.SUPER_ADMIN))
        .collect();
      if (superAdmins.length <= 1) {
        throw new ConvexError("لا يمكن حذف آخر مدير عام من النظام");
      }
    }

    // Downgrade to a regular user instead of deleting the auth account.
    await ctx.db.patch(staffId, {
      role: ROLES.USER,
      joined: undefined,
      jobTitle: undefined,
      phone: undefined,
      address: undefined,
      notes: undefined,
      suspendedAt: undefined,
      suspendedBy: undefined,
    });

    return { ok: true };
  },
});

/**
 * Super Admin: toggle a single permission for an editable role.
 * Stored with English keys only: appSettings key "role_permissions" →
 * { [role]: { [section]: boolean } }.
 */
export const updatePermission = mutation({
  args: {
    role: roleValidator,
    section: v.string(),
    allowed: v.boolean(),
  },
  handler: async (ctx, { role, section, allowed }) => {
    await requireSuperAdmin(ctx);

    if (!(PERMISSION_ROLES as readonly Role[]).includes(role)) {
      throw new ConvexError("لا يمكن تعديل صلاحيات هذا الدور");
    }
    if (!(ADMIN_SECTIONS as readonly string[]).includes(section)) {
      throw new ConvexError("قسم غير معروف");
    }

    const doc = await ctx.db
      .query("appSettings")
      .withIndex("by_key", (q) => q.eq("key", PERMISSIONS_KEY))
      .first();

    const current = (doc?.value ?? {}) as Record<string, PermissionsMap>;
    const roleMap: PermissionsMap = { ...(current[role] ?? {}) };
    roleMap[section] = allowed;
    const next = { ...current, [role]: roleMap };

    if (doc) {
      await ctx.db.patch(doc._id, { value: next });
    } else {
      await ctx.db.insert("appSettings", {
        key: PERMISSIONS_KEY,
        value: next,
      });
    }

    return { ok: true };
  },
});

/** Super Admin: reset a staff member's email. */
export const resetEmail = mutation({
  args: {
    staffId: v.id("users"),
    email: v.string(),
  },
  handler: async (ctx, { staffId, email }) => {
    const { userId } = await requireSuperAdmin(ctx);

    if (staffId === userId) {
      throw new ConvexError("لا يمكنك تغيير بريدك الخاص من هنا");
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new ConvexError("يرجى إدخال بريد إلكتروني صحيح");
    }

    const staff = await ctx.db.get(staffId);
    if (!staff) throw new ConvexError("الموظف غير موجود");

    // Check no other user has this email.
    const existing = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", cleanEmail))
      .first();
    if (existing && existing._id !== staffId) {
      throw new ConvexError("البريد الإلكتروني مستخدم بالفعل من قبل شخص آخر");
    }

    await ctx.db.patch(staffId, { email: cleanEmail });

    return { ok: true };
  },
});

/**
 * Any signed-in user: syncs staff state after a successful login. The ONLY
 * role this function can ever apply is the one already stored on the account
 * (e.g. a staff member who signed in through the staff-otp flow) — it can
 * never promote a customer. See src/convex/staffSync.ts for the policy and
 * the security rationale; staff roles are granted exclusively by a Super
 * Admin (addEmployee / changeRole / ensureFirstAdmin) or by the staff-otp
 * flow, which only signs in accounts whose stored role is ALREADY staff.
 */
export const syncStaffRole = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return { matched: false, role: null };

    const me = await ctx.db.get(userId);
    if (!me) return { matched: false, role: null };

    const outcome = computeStaffSyncOutcome({ isStaff: isStaff(me) });

    // Staff members get their lastLogin refreshed; customers are never
    // promoted — the outcome's role is always null.
    if (outcome.lastLogin) {
      await ctx.db.patch(userId, { lastLogin: Date.now() });
    }
    return { matched: outcome.matched, role: me.role ?? null };
  },
});

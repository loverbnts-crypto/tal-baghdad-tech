/**
 * rbac/permissions.service.ts — server-side role + permission resolution.
 *
 * The ONLY source of truth for what a user may do. Mirrors the 0002 RBAC
 * seed (super_admin → everything; admin → everything except employees.* /
 * audit.read / settings.manage; employee → operational defaults refined by
 * employee_permissions overrides; customer → nothing) plus the Convex role
 * model (src/convex/roles.ts).
 *
 * Rules implemented here:
 *  - Role comes from `user_roles` (granted rows only); no row → 'customer'.
 *  - super_admin always has every permission.
 *  - employee role permissions can be denied/granted per employee via
 *    employee_permissions (granted = true|false).
 *  - Suspension (employees.suspended_at) is NOT a permission — it is
 *    enforced by the auth middleware on every request.
 */
import type { Db } from "../common/db.js";
import { internal } from "../common/errors.js";

export type Role = "customer" | "employee" | "admin" | "super_admin";

export const STAFF_ROLES: readonly Role[] = ["employee", "admin", "super_admin"];

export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
  role: Role;
  suspendedAt: number | null;
}

export interface EffectivePermissions {
  /** Granted permission keys (e.g. "orders.update"). */
  permissions: Set<string>;
  /** Admin dashboard sections this user may open. */
  sections: string[];
}

const ALL_SECTIONS: string[] = [
  "overview",
  "products",
  "orders",
  "installments",
  "repairs",
  "warranties",
  "customers",
  "inquiries",
  "coupons",
  "cms",
  "employees",
  "settings",
];

export function isStaffRole(role: Role): boolean {
  return (STAFF_ROLES as readonly Role[]).includes(role);
}

/**
 * Load a user's effective permissions. Call once per authenticated request
 * (the result is attached to the request by the auth middleware).
 */
export async function loadEffectivePermissions(db: Db, user: AuthUser): Promise<EffectivePermissions> {
  const permissions = new Set<string>();

  if (user.role === "super_admin") {
    const rows = await db.query<{ key: string }>(`SELECT key FROM permissions`);
    for (const r of rows) permissions.add(r.key);
    return { permissions, sections: [...ALL_SECTIONS] };
  }

  if (user.role === "admin") {
    const rows = await db.query<{ key: string }>(
      `SELECT p.key FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.granted`,
    );
    for (const r of rows) permissions.add(r.key);
    return { permissions, sections: [...ALL_SECTIONS] };
  }

  if (user.role === "employee") {
    const rows = await db.query<{ key: string }>(
      `SELECT p.key FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.granted`,
    );
    for (const r of rows) permissions.add(r.key);

    // Per-employee overrides: employee_permissions.granted=false DENIES a
    // default permission; granted=true ADDS one beyond the role defaults.
    const overrides = await db.query<{ key: string; granted: boolean }>(
      `SELECT p.key, ep.granted FROM employee_permissions ep
       JOIN permissions p ON p.id = ep.permission_id
       JOIN employees e ON e.id = ep.employee_id
       WHERE e.user_id = $1`,
      [user.id],
    );
    for (const o of overrides) {
      if (o.granted) permissions.add(o.key);
      else permissions.delete(o.key);
    }

    const sectionRows = await db.query<{ section: string }>(
      `SELECT section FROM employee_sections es
       JOIN employees e ON e.id = es.employee_id
       WHERE e.user_id = $1`,
      [user.id],
    );
    return { permissions, sections: sectionRows.map((r) => r.section) };
  }

  // customer — no dashboard permissions by design (resource-level ownership
  // checks apply on storefront endpoints instead).
  return { permissions, sections: [] };
}

/** Resolve a user row's role + suspension from the DB. */
export async function resolveUserAuth(
  db: Db,
  userId: string,
): Promise<AuthUser | null> {
  const rows = await db.query<Record<string, unknown>>(
    `SELECT id, email, name FROM users WHERE id = $1 AND deleted_at IS NULL`,
    [userId],
  );
  const user = rows[0];
  if (!user) return null;

  const roleRows = await db.query<{ key: string }>(
    `SELECT r.key FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = $1 AND ur.granted`,
    [userId],
  );
  const role: Role = (roleRows[0]?.key as Role | undefined) ?? "customer";

  const emp = await db.query<{ suspended_at: number | null }>(
    `SELECT suspended_at FROM employees WHERE user_id = $1 AND deleted_at IS NULL`,
    [userId],
  );
  const suspendedAt = emp[0]?.suspended_at ?? null;

  // A staff role without an employees row is a broken state — fail closed.
  if (isStaffRole(role) && emp.length === 0) {
    throw internal(`user ${userId} has staff role "${role}" but no employees record`);
  }

  return {
    id: String(user.id),
    email: user.email === null ? null : String(user.email),
    name: user.name === null ? null : String(user.name),
    role,
    suspendedAt,
  };
}

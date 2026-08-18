import { internal } from "../common/errors.js";
export const STAFF_ROLES = ["employee", "admin", "super_admin"];
const ALL_SECTIONS = [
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
export function isStaffRole(role) {
    return STAFF_ROLES.includes(role);
}
/**
 * Load a user's effective permissions. Call once per authenticated request
 * (the result is attached to the request by the auth middleware).
 */
export async function loadEffectivePermissions(db, user) {
    const permissions = new Set();
    if (user.role === "super_admin") {
        const rows = await db.query(`SELECT key FROM permissions`);
        for (const r of rows)
            permissions.add(r.key);
        return { permissions, sections: [...ALL_SECTIONS] };
    }
    if (user.role === "admin") {
        const rows = await db.query(`SELECT p.key FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.granted`);
        for (const r of rows)
            permissions.add(r.key);
        return { permissions, sections: [...ALL_SECTIONS] };
    }
    if (user.role === "employee") {
        const rows = await db.query(`SELECT p.key FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.granted`);
        for (const r of rows)
            permissions.add(r.key);
        // Per-employee overrides: employee_permissions.granted=false DENIES a
        // default permission; granted=true ADDS one beyond the role defaults.
        const overrides = await db.query(`SELECT p.key, ep.granted FROM employee_permissions ep
       JOIN permissions p ON p.id = ep.permission_id
       JOIN employees e ON e.id = ep.employee_id
       WHERE e.user_id = $1`, [user.id]);
        for (const o of overrides) {
            if (o.granted)
                permissions.add(o.key);
            else
                permissions.delete(o.key);
        }
        const sectionRows = await db.query(`SELECT section FROM employee_sections es
       JOIN employees e ON e.id = es.employee_id
       WHERE e.user_id = $1`, [user.id]);
        return { permissions, sections: sectionRows.map((r) => r.section) };
    }
    // customer — no dashboard permissions by design (resource-level ownership
    // checks apply on storefront endpoints instead).
    return { permissions, sections: [] };
}
/** Resolve a user row's role + suspension from the DB. */
export async function resolveUserAuth(db, userId) {
    const rows = await db.query(`SELECT id, email, name FROM users WHERE id = $1 AND deleted_at IS NULL`, [userId]);
    const user = rows[0];
    if (!user)
        return null;
    const roleRows = await db.query(`SELECT r.key FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = $1 AND ur.granted`, [userId]);
    const role = roleRows[0]?.key ?? "customer";
    const emp = await db.query(`SELECT suspended_at FROM employees WHERE user_id = $1 AND deleted_at IS NULL`, [userId]);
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

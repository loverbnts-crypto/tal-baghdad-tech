/**
 * employees/employees.routes.ts — /api/v1/employees/*
 *
 * Every endpoint is Super Admin only (requireSuperAdmin — which also rejects
 * a suspended super admin even with an old session). Mirrors
 * src/convex/employees.ts:
 *  - cannot suspend/delete/change-role SELF
 *  - cannot remove the LAST active super_admin
 *  - suspension is stored on employees.suspended_at and enforced
 *    server-side by the auth middleware on EVERY request (an old session of
 *    a suspended employee is denied everywhere).
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { badRequest, conflict, forbidden, notFound } from "../common/errors.js";
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import type { AuthMiddleware } from "../middleware/auth.js";
import type { AuditService } from "../audit/audit.service.js";

const AddEmployeeBody = z.object({
  name: z.string().min(1).max(120),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().max(20).optional(),
  jobTitle: z.string().max(120).optional(),
  role: z.enum(["employee", "admin"]),
});

const UpdateProfileBody = z.object({
  name: z.string().min(1).max(120).optional(),
  jobTitle: z.string().max(120).nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
  address: z.string().max(300).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

const ChangeRoleBody = z.object({ role: z.enum(["employee", "admin", "super_admin"]) });
const ResetEmailBody = z.object({ email: z.string().trim().toLowerCase().email() });

const STAFF_LIST_SELECT = `u.id, u.name, u.email, r.key AS role, e.job_title, e.phone, e.address, e.notes, e.joined_at, e.last_login_at, e.suspended_at`;

export function registerEmployeesRoutes(
  app: FastifyInstance,
  deps: { db: Db; authMiddleware: AuthMiddleware; audit: AuditService },
): void {
  const { db, authMiddleware, audit } = deps;

  const requireSuperAdmin = authMiddleware.requireSuperAdmin();

  const userRole = async (userId: string): Promise<string | null> => {
    const rows = await db.query<{ key: string }>(
      `SELECT r.key FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND ur.granted`,
      [userId],
    );
    return rows[0]?.key ?? null;
  };

  const countActiveSuperAdmins = async (): Promise<number> => {
    const rows = await db.query<{ c: number }>(
      `SELECT count(*)::int AS c FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       JOIN employees e ON e.user_id = ur.user_id
       WHERE r.key = 'super_admin' AND ur.granted AND e.suspended_at IS NULL AND e.deleted_at IS NULL`,
    );
    return rows[0]?.c ?? 0;
  };

  app.get("/", { preHandler: requireSuperAdmin }, async () => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT ${STAFF_LIST_SELECT}
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.granted
       JOIN roles r ON r.id = ur.role_id
       LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE r.key IN ('super_admin', 'admin', 'employee') AND u.deleted_at IS NULL
       ORDER BY e.joined_at DESC NULLS LAST`,
    );
    return { staff: apiRows(rows) };
  });

  app.get("/:staffId", { preHandler: requireSuperAdmin }, async (request) => {
    const { staffId } = request.params as { staffId: string };
    const rows = await db.query<Record<string, unknown>>(
      `SELECT ${STAFF_LIST_SELECT}
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.granted
       JOIN roles r ON r.id = ur.role_id
       LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE u.id = $1 AND r.key IN ('super_admin', 'admin', 'employee') AND u.deleted_at IS NULL`,
      [staffId],
    );
    if (!rows[0]) throw notFound("الموظف غير موجود", "employee_not_found");
    return { staff: apiRows(rows)[0] };
  });

  app.post("/", { preHandler: requireSuperAdmin }, async (request) => {
    const body = validate(AddEmployeeBody, request.body);
    const existing = await db.query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [body.email]);
    if (existing[0]) throw conflict("هذا البريد الإلكتروني مستخدم بالفعل من قبل موظف آخر", "email_in_use");

    return db.txWithActor(request.auth.user!.id, async (client) => {
      const user = await client.query<{ id: string }>(
        `INSERT INTO users (email, name, email_verified_at) VALUES ($1, $2, now()) RETURNING id`,
        [body.email, body.name.trim()],
      );
      const userId = user.rows[0]!.id;
      await client.query(
        `INSERT INTO employees (user_id, job_title, phone, joined_at) VALUES ($1, $2, $3, now())`,
        [userId, body.jobTitle?.trim() || null, body.phone?.trim() || null],
      );
      await client.query(
        `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key = $2`,
        [userId, body.role],
      );
      return { ok: true, userId };
    });
  });

  app.patch("/:staffId", { preHandler: requireSuperAdmin }, async (request) => {
    const { staffId } = request.params as { staffId: string };
    const body = validate(UpdateProfileBody, request.body);
    const res = await db.query<{ id: string }>(`SELECT id FROM employees WHERE user_id = $1 AND deleted_at IS NULL`, [staffId]);
    if (!res[0]) throw notFound("الموظف غير موجود", "employee_not_found");
    // Name lives on the account (users); the rest on the employee record.
    if (body.name !== undefined) {
      await db.query(`UPDATE users SET name = $2 WHERE id = $1`, [staffId, body.name.trim()]);
    }
    const sets: string[] = [];
    const params: unknown[] = [];
    if (body.jobTitle !== undefined) {
      params.push(body.jobTitle?.trim() || null);
      sets.push(`job_title = $${params.length}`);
    }
    if (body.phone !== undefined) {
      params.push(body.phone?.trim() || null);
      sets.push(`phone = $${params.length}`);
    }
    if (body.address !== undefined) {
      params.push(body.address?.trim() || null);
      sets.push(`address = $${params.length}`);
    }
    if (body.notes !== undefined) {
      params.push(body.notes?.trim() || null);
      sets.push(`notes = $${params.length}`);
    }
    if (sets.length > 0) {
      params.push(staffId);
      await db.query(`UPDATE employees SET ${sets.join(", ")} WHERE user_id = $${params.length}`, params);
    }
    return { ok: true };
  });

  // Suspension — the critical staff-access control. Stored on
  // employees.suspended_at; the auth middleware rejects suspended staff on
  // every request (old sessions included).
  app.post("/:staffId/suspend", { preHandler: requireSuperAdmin }, async (request) => {
    const { staffId } = request.params as { staffId: string };
    const actorId = request.auth.user!.id;
    if (staffId === actorId) throw badRequest("لا يمكنك تعليق حسابك الخاص", "cannot_suspend_self");

    const rows = await db.query<{ id: string; suspended_at: number | null }>(
      `SELECT id, suspended_at FROM employees WHERE user_id = $1 AND deleted_at IS NULL`,
      [staffId],
    );
    const emp = rows[0];
    if (!emp) throw notFound("الموظف غير موجود", "employee_not_found");
    if (emp.suspended_at !== null) throw badRequest("الموظف موقوف مسبقاً", "already_suspended");

    const targetRole = await userRole(staffId);
    if (targetRole === "super_admin" && (await countActiveSuperAdmins()) <= 1) {
      throw forbidden("لا يمكن تعليق آخر مدير عام نشط", "last_super_admin");
    }

    await db.query(
      `UPDATE employees SET suspended_at = now(), suspended_by = $2 WHERE user_id = $1`,
      [staffId, actorId],
    );
    await audit.write({
      actorUserId: actorId,
      action: "employee.suspend",
      resource: "employees",
      resourceId: staffId,
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return { ok: true };
  });

  app.post("/:staffId/activate", { preHandler: requireSuperAdmin }, async (request) => {
    const { staffId } = request.params as { staffId: string };
    const res = await db.query<{ id: string }>(
      `UPDATE employees SET suspended_at = NULL, suspended_by = NULL WHERE user_id = $1 AND deleted_at IS NULL RETURNING id`,
      [staffId],
    );
    if (!res[0]) throw notFound("الموظف غير موجود", "employee_not_found");
    return { ok: true };
  });

  app.patch("/:staffId/role", { preHandler: requireSuperAdmin }, async (request) => {
    const { staffId } = request.params as { staffId: string };
    const body = validate(ChangeRoleBody, request.body);
    const actorId = request.auth.user!.id;
    if (staffId === actorId) throw badRequest("لا يمكنك تغيير دورك الخاص", "cannot_change_own_role");

    const currentRole = await userRole(staffId);
    if (!currentRole) throw notFound("الموظف غير موجود", "employee_not_found");

    if (currentRole === "super_admin" && body.role !== "super_admin" && (await countActiveSuperAdmins()) <= 1) {
      throw forbidden("لا يمكن إزالة آخر مدير عام من النظام", "last_super_admin");
    }

    await db.tx(async (client) => {
      await client.query(`DELETE FROM user_roles WHERE user_id = $1`, [staffId]);
      await client.query(
        `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key = $2`,
        [staffId, body.role],
      );
    });
    return { ok: true };
  });

  app.post("/:staffId/reset-email", { preHandler: requireSuperAdmin }, async (request) => {
    const { staffId } = request.params as { staffId: string };
    const body = validate(ResetEmailBody, request.body);
    if (staffId === request.auth.user!.id) throw badRequest("لا يمكنك تغيير بريدك الخاص من هنا", "cannot_change_own_email");
    const clash = await db.query<{ id: string }>(`SELECT id FROM users WHERE email = $1 AND id <> $2`, [body.email, staffId]);
    if (clash[0]) throw conflict("البريد الإلكتروني مستخدم بالفعل من قبل شخص آخر", "email_in_use");
    await db.query(`UPDATE users SET email = $2 WHERE id = $1`, [staffId, body.email]);
    return { ok: true };
  });

  // Remove = downgrade to customer (never deletes the auth account).
  app.delete("/:staffId", { preHandler: requireSuperAdmin }, async (request) => {
    const { staffId } = request.params as { staffId: string };
    const actorId = request.auth.user!.id;
    if (staffId === actorId) throw badRequest("لا يمكنك حذف حسابك الخاص", "cannot_delete_self");
    const currentRole = await userRole(staffId);
    if (!currentRole) throw notFound("الموظف غير موجود", "employee_not_found");
    if (currentRole === "super_admin" && (await countActiveSuperAdmins()) <= 1) {
      throw forbidden("لا يمكن حذف آخر مدير عام من النظام", "last_super_admin");
    }
    await db.tx(async (client) => {
      await client.query(`DELETE FROM user_roles WHERE user_id = $1`, [staffId]);
      await client.query(`UPDATE employees SET deleted_at = now() WHERE user_id = $1`, [staffId]);
    });
    return { ok: true };
  });
}

/**
 * users/users.routes.ts — /api/v1/users/*
 *
 * Customer/user self-service account endpoints. The identity ALWAYS comes
 * from the validated session (request.auth.user.id) — never from the URL or
 * body — so there is no IDOR surface: a user can only ever read/update
 * their own account.
 *
 * Mirrors the current Convex behavior (src/convex/users.ts, customers.ts):
 *  - name lives on the account (users.name),
 *  - customer profile fields live on the customers row (phone, address…),
 *  - staff profile fields (job_title, phone, address, notes) are managed by
 *    Super Admins through /api/v1/employees/* — not editable here.
 * Role changes, email changes and suspension are staff-admin operations and
 * are intentionally not exposed in this module.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { apiRows } from "../common/db.js";
import { conflict, notFound } from "../common/errors.js";
import { normalizeOrderPhone, isValidNormalizedPhone } from "../common/phones.js";
import type { Db } from "../common/db.js";
import type { AuthMiddleware } from "../middleware/auth.js";
import type { AuditService } from "../audit/audit.service.js";

const UpdateMeBody = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  // Customer profile (self-service). Staff profile fields are admin-managed.
  phone: z.string().max(20).optional(),
  altPhone: z.string().max(20).nullable().optional(),
  governorate: z.string().max(120).nullable().optional(),
  city: z.string().max(120).nullable().optional(),
  address: z.string().max(300).nullable().optional(),
  landmark: z.string().max(300).nullable().optional(),
});

export function registerUsersRoutes(
  app: FastifyInstance,
  deps: { db: Db; authMiddleware: AuthMiddleware; audit?: AuditService },
): void {
  const { db, authMiddleware, audit } = deps;
  const requireAuth = authMiddleware.requireAuth();

  app.get("/me", { preHandler: requireAuth }, async (request) => {
    const userId = request.auth!.user!.id;
    const rows = await db.query<Record<string, unknown>>(
      `SELECT u.id, u.email, u.name, u.created_at,
              r.key AS role,
              e.job_title, e.phone AS staff_phone, e.address AS staff_address,
              e.joined_at, e.last_login_at, e.suspended_at,
              c.phone AS customer_phone, c.alt_phone, c.governorate, c.city,
              c.address AS customer_address, c.landmark, c.order_count,
              c.completed_orders, c.total_spent, c.tier
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.granted
       LEFT JOIN roles r ON r.id = ur.role_id
       LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       LEFT JOIN customers c ON c.user_id = u.id AND c.deleted_at IS NULL
       WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [userId],
    );
    const row = apiRows(rows)[0];
    if (!row) throw notFound("الحساب غير موجود", "user_not_found");
    return { user: row };
  });

  app.patch("/me", { preHandler: requireAuth }, async (request) => {
    const body = validate(UpdateMeBody, request.body);
    const userId = request.auth!.user!.id;
    const actorId = userId;

    // Name lives on the account (users).
    if (body.name !== undefined) {
      await db.query(`UPDATE users SET name = $2 WHERE id = $1`, [userId, body.name.trim()]);
    }

    // Customer profile fields (only if a customers row is linked).
    const sets: string[] = [];
    const params: unknown[] = [];
    if (body.phone !== undefined) {
      const normalized = normalizeOrderPhone(body.phone);
      if (!isValidNormalizedPhone(normalized)) {
        // Keep validation behavior identical to the store: any non-Iraqi
        // mobile format is rejected rather than silently stored unnormalized.
        throw conflict("رقم الهاتف غير صحيح — استخدم رقم عراقي بصيغة 07XXXXXXXXX", "invalid_phone");
      }
      params.push(normalized);
      sets.push(`phone = $${params.length}`);
    }
    if (body.altPhone !== undefined) {
      params.push(body.altPhone ? normalizeOrderPhone(body.altPhone) : null);
      sets.push(`alt_phone = $${params.length}`);
    }
    if (body.governorate !== undefined) {
      params.push(body.governorate?.trim() || null);
      sets.push(`governorate = $${params.length}`);
    }
    if (body.city !== undefined) {
      params.push(body.city?.trim() || null);
      sets.push(`city = $${params.length}`);
    }
    if (body.address !== undefined) {
      params.push(body.address?.trim() || null);
      sets.push(`address = $${params.length}`);
    }
    if (body.landmark !== undefined) {
      params.push(body.landmark?.trim() || null);
      sets.push(`landmark = $${params.length}`);
    }

    if (sets.length > 0) {
      // Unique phone must not clash with another customer's row.
      if (body.phone !== undefined) {
        const clash = await db.query<{ id: string }>(
          `SELECT id FROM customers WHERE phone = $1 AND user_id IS DISTINCT FROM $2 AND deleted_at IS NULL`,
          [params[0], userId],
        );
        if (clash[0]) throw conflict("رقم الهاتف مستخدم بالفعل من قبل عميل آخر", "phone_in_use");
      }
      const updated = await db.query<{ id: string }>(
        `UPDATE customers SET ${sets.join(", ")} WHERE user_id = $1 AND deleted_at IS NULL RETURNING id`,
        [...params, userId],
      );
      if (!updated[0]) throw notFound("ملف العميل غير موجود", "customer_not_found");
    }

    await audit?.write({
      actorUserId: actorId,
      action: "users.update_profile",
      resource: "users",
      resourceId: userId,
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return { ok: true };
  });
}

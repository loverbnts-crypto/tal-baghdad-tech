/**
 * inquiries/inquiries.routes.ts — /api/v1/inquiries/*
 *
 * Public: POST / (contact form; rate-limited per phone).
 * Staff: list / update status / delete (inquiries.read|update|delete).
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
import { badRequest, notFound, tooManyRequests } from "../common/errors.js";
import { normalizeOrderPhone } from "../common/phones.js";
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const INQUIRY_RATE_MAX_PER_WINDOW = 5;
const INQUIRY_RATE_WINDOW_MS = 60 * 60_000;

const CreateBody = z.object({
  name: z.string().min(1).max(120),
  phone: z.string().min(6).max(20),
  email: z.string().email().max(200).optional(),
  subject: z.string().min(1).max(200),
  message: z.string().min(1).max(4000),
});

const UpdateBody = z.object({
  status: z.enum(["new", "read", "archived"]),
  replyNotes: z.string().max(4000).optional(),
});

const ROW_SELECT = `id, name, phone, email, subject, message, status, read_at, reply_notes, created_at`;

export function registerInquiriesRoutes(
  app: FastifyInstance,
  deps: { db: Db; authMiddleware: AuthMiddleware },
): void {
  const { db, authMiddleware } = deps;

  app.post("/", async (request) => {
    const body = validate(CreateBody, request.body);
    const phone = normalizeOrderPhone(body.phone);
    if (!/^0\d{9,10}$/.test(phone)) throw badRequest("يرجى إدخال رقم هاتف صحيح", "phone_invalid");

    const rate = await db.query<{ c: number }>(
      `SELECT count(*)::int AS c FROM inquiries
       WHERE phone = $1 AND created_at > now() - ($2 || ' milliseconds')::interval`,
      [phone, String(INQUIRY_RATE_WINDOW_MS)],
    );
    if ((rate[0]?.c ?? 0) >= INQUIRY_RATE_MAX_PER_WINDOW) {
      throw tooManyRequests("وصلت إلى الحد الأقصى للرسائل خلال ساعة — حاول لاحقاً", "inquiry_rate_limited");
    }

    const rows = await db.query<Record<string, unknown>>(
      `INSERT INTO inquiries (name, phone, email, subject, message)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${ROW_SELECT}`,
      [body.name.trim(), phone, body.email?.trim() || null, body.subject.trim(), body.message.trim()],
    );
    return apiRows(rows)[0];
  });

  app.get("/", { preHandler: authMiddleware.requirePermission("inquiries.read") }, async (request) => {
    const { offset, limit } = parsePagination(request.query as { offset?: unknown; limit?: unknown });
    const q = request.query as { search?: string; status?: string };
    const where: string[] = ["deleted_at IS NULL"];
    const params: unknown[] = [];
    if (q.status && ["new", "read", "archived"].includes(q.status)) {
      params.push(q.status);
      where.push(`status = $${params.length}`);
    }
    if (q.search) {
      const s = q.search.trim();
      params.push(`%${s}%`);
      where.push(`(name ILIKE $${params.length} OR phone ILIKE $${params.length} OR subject ILIKE $${params.length})`);
    }
    params.push(limit, offset);
    const whereSql = where.join(" AND ");
    const rows = await db.query<Record<string, unknown>>(
      `SELECT ${ROW_SELECT} FROM inquiries WHERE ${whereSql} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    const total = await db.query<{ c: number }>(`SELECT count(*)::int AS c FROM inquiries WHERE ${whereSql}`, params.slice(0, -2));
    return { rows: apiRows(rows), total: total[0]?.c ?? 0 };
  });

  app.get("/stats", { preHandler: authMiddleware.requirePermission("inquiries.read") }, async () => {
    const rows = await db.query<{ status: string; c: number }>(`SELECT status, count(*)::int AS c FROM inquiries WHERE deleted_at IS NULL GROUP BY status`);
    const out: Record<string, number> = { new: 0, read: 0, archived: 0 };
    let total = 0;
    for (const r of rows) {
      out[r.status] = r.c;
      total += r.c;
    }
    return { total, ...out };
  });

  app.patch("/:id", { preHandler: authMiddleware.requirePermission("inquiries.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(UpdateBody, request.body);
    const rows = await db.query<Record<string, unknown>>(
      `UPDATE inquiries SET status = $2, read_at = CASE WHEN $2 = 'read' THEN COALESCE(read_at, now()) ELSE read_at END,
              reply_notes = COALESCE($3, reply_notes)
       WHERE id = $1 AND deleted_at IS NULL RETURNING ${ROW_SELECT}`,
      [id, body.status, body.replyNotes?.trim() || null],
    );
    if (!rows[0]) throw notFound("الاستفسار غير موجود", "inquiry_not_found");
    return apiRows(rows)[0];
  });

  app.delete("/:id", { preHandler: authMiddleware.requirePermission("inquiries.delete") }, async (request) => {
    const { id } = request.params as { id: string };
    const res = await db.query<{ id: string }>(`UPDATE inquiries SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id`, [id]);
    if (!res[0]) throw notFound("الاستفسار غير موجود", "inquiry_not_found");
    return { ok: true };
  });
}

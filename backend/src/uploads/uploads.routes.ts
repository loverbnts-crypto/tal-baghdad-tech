/**
 * uploads/uploads.routes.ts — /api/v1/uploads/*
 *
 * Mirrors src/convex/uploads.ts: the storefront lets GUESTS attach files to
 * installment/repair requests BEFORE submitting, so the upload endpoint
 * cannot require a signed-in user. Instead:
 *
 *  1. POST /uploads/ticket {kind} — public, rate-capped per kind (max 100
 *     outstanding, 15 min TTL). The ticket's token is stored HASHED.
 *  2. POST /uploads/url {token} — public; verifies the ticket (exists,
 *     unexpired, unused), consumes it ONCE (atomic UPDATE), then returns a
 *     short-lived signed PUT URL + the server-generated opaque storageKey.
 *
 * Knowing the endpoints alone can no longer mint unlimited upload URLs; the
 * server enforces the ticket, its expiry, its single use and the per-kind
 * cap.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { badRequest, forbidden } from "../common/errors.js";
import { sha256Hex } from "../security/hash.js";
import { randomToken } from "../security/random.js";
import type { Db } from "../common/db.js";
import type { StorageProvider } from "../storage/storage.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const TICKET_TTL_MS = 15 * 60_000;
const TICKET_MAX_ACTIVE_PER_KIND = 100;
const UPLOAD_KINDS = ["installment", "repair"] as const;

const TicketBody = z.object({ kind: z.enum(UPLOAD_KINDS) });
const UrlBody = z.object({ token: z.string().min(10).max(200) });

export function registerUploadsRoutes(
  app: FastifyInstance,
  deps: { db: Db; storage: StorageProvider; authMiddleware: AuthMiddleware },
): void {
  const { db, storage, authMiddleware } = deps;

  app.post("/ticket", { preHandler: authMiddleware.optional() }, async (request) => {
    const body = validate(TicketBody, request.body);
    const now = Date.now();

    // Lazy housekeeping: drop expired tickets so the table never grows
    // unbounded.
    await db.query(`DELETE FROM upload_tickets WHERE expires_at < now()`);

    const active = await db.query<{ c: number }>(
      `SELECT count(*)::int AS c FROM upload_tickets
       WHERE kind = $1 AND expires_at >= now() AND used_at IS NULL`,
      [body.kind],
    );
    if ((active[0]?.c ?? 0) >= TICKET_MAX_ACTIVE_PER_KIND) {
      throw forbidden("وصل عدد طلبات الرفع إلى الحد الأقصى حالياً — حاول بعد لحظات", "upload_ticket_cap");
    }

    const token = randomToken(24);
    const userId = request.auth?.user?.id ?? null;
    await db.query(
      `INSERT INTO upload_tickets (token_hash, kind, user_id, ip, user_agent, created_at, expires_at)
       VALUES ($1, $2, $3, $4::inet, $5, now(), now() + ($6 || ' milliseconds')::interval)`,
      [sha256Hex(token), body.kind, userId, request.clientIp, request.clientUserAgent, String(TICKET_TTL_MS)],
    );
    return { token, expiresAt: now + TICKET_TTL_MS };
  });

  app.post("/url", { preHandler: authMiddleware.optional() }, async (request) => {
    const body = validate(UrlBody, request.body);
    const tokenHash = sha256Hex(body.token);

    const rows = await db.query<{ id: string; kind: string; expires_at: number; used_at: number | null }>(
      `SELECT id, kind, expires_at, used_at FROM upload_tickets WHERE token_hash = $1`,
      [tokenHash],
    );
    const ticket = rows[0];
    if (!ticket) throw badRequest("رمز الرفع غير صالح أو منتهي", "upload_ticket_invalid");
    if (ticket.used_at !== null) throw badRequest("رمز الرفع مستخدم مسبقاً", "upload_ticket_used");
    if (Date.now() > ticket.expires_at) throw badRequest("انتهت صلاحية رمز الرفع — اطلب رمزاً جديداً", "upload_ticket_expired");

    // Single-use: consume BEFORE handing out the URL.
    const consumed = await db.query<{ id: string }>(
      `UPDATE upload_tickets SET used_at = now() WHERE id = $1 AND used_at IS NULL RETURNING id`,
      [ticket.id],
    );
    if (!consumed[0]) throw badRequest("رمز الرفع مستخدم مسبقاً", "upload_ticket_used");

    const ext = ticket.kind === "installment" ? "pdf" : "jpg";
    const storageKey = storage.newObjectKey(ext);
    const { uploadUrl, expiresAt } = await storage.getUploadUrl(storageKey, { contentType: "*/*" });
    return { uploadUrl, storageKey, expiresAt, kind: ticket.kind };
  });
}

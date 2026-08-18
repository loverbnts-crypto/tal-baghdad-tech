/**
 * cms/cms.routes.ts — /api/v1/cms/*
 *
 * Public read: the storefront's content (hero text, banners, policies,
 * sections). Staff update: cms.update. The write path records the actor so
 * audit triggers capture who changed the store content.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { badRequest } from "../common/errors.js";
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const ContentKey = z.enum(["hero", "about", "contact", "social", "footer", "seo", "settings", "homeSections"]);

export function registerCmsRoutes(
  app: FastifyInstance,
  deps: { db: Db; authMiddleware: AuthMiddleware },
): void {
  const { db, authMiddleware } = deps;

  // --- public reads -------------------------------------------------------

  app.get("/content", async () => {
    const rows = await db.query<{ key: string; value: unknown }>(`SELECT key, value FROM cms_content`);
    const out: Record<string, unknown> = {};
    for (const r of rows) out[r.key] = r.value;
    return out;
  });

  app.get("/banners", async () => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT id, title, subtitle, link, position FROM cms_banners
       WHERE active AND deleted_at IS NULL AND (start_at IS NULL OR start_at <= now()) AND (end_at IS NULL OR end_at >= now())
       ORDER BY position`,
    );
    return apiRows(rows);
  });

  app.get("/policies", async () => {
    const rows = await db.query<{ key: string; title: string; content: string }>(`SELECT key, title, content FROM cms_policies`);
    const out: Record<string, { title: string; content: string }> = {};
    for (const r of rows) out[r.key] = { title: r.title, content: r.content };
    return out;
  });

  app.get("/sections", async () => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT id, section_key, label, enabled, title, eyebrow, brands, max_count, rail_count, product_ids, position
       FROM store_sections WHERE enabled ORDER BY position`,
    );
    return apiRows(rows);
  });

  app.get("/settings", async () => {
    const rows = await db.query<{ karbala_fee: number; other_fee: number }>(`SELECT karbala_fee, other_fee FROM store_settings WHERE id = 1`);
    return rows[0] ?? { karbala_fee: 3000, other_fee: 7000 };
  });

  // --- staff writes -------------------------------------------------------

  app.post("/content", { preHandler: authMiddleware.requirePermission("cms.update") }, async (request) => {
    const body = validate(z.object({ key: ContentKey, value: z.unknown() }), request.body);
    await db.query(
      `INSERT INTO cms_content (key, value, updated_by)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by`,
      [body.key, JSON.stringify(body.value ?? {}), request.auth.user!.id],
    );
    return { ok: true };
  });

  app.post("/policies", { preHandler: authMiddleware.requirePermission("cms.update") }, async (request) => {
    const body = validate(z.object({ key: z.enum(["privacy", "terms", "return", "shipping"]), title: z.string().min(1).max(200), content: z.string().min(1).max(50_000) }), request.body);
    await db.query(
      `INSERT INTO cms_policies (key, title, content, updated_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (key) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content, updated_by = EXCLUDED.updated_by`,
      [body.key, body.title.trim(), body.content, request.auth.user!.id],
    );
    return { ok: true };
  });

  app.post("/banners", { preHandler: authMiddleware.requirePermission("cms.update") }, async (request) => {
    const body = validate(
      z.object({ title: z.string().min(1).max(200), subtitle: z.string().max(300).optional(), link: z.string().max(500).optional(), active: z.boolean().default(true), position: z.number().int().min(0).default(0) }),
      request.body,
    );
    const rows = await db.query<{ id: string }>(
      `INSERT INTO cms_banners (title, subtitle, link, active, position) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [body.title.trim(), body.subtitle?.trim() || null, body.link?.trim() || null, body.active, body.position],
    );
    return { id: rows[0]!.id };
  });

  app.patch("/banners/:id", { preHandler: authMiddleware.requirePermission("cms.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(z.object({ active: z.boolean().optional(), position: z.number().int().min(0).optional() }), request.body);
    const sets: string[] = [];
    const params: unknown[] = [];
    if (body.active !== undefined) {
      params.push(body.active);
      sets.push(`active = $${params.length}`);
    }
    if (body.position !== undefined) {
      params.push(body.position);
      sets.push(`position = $${params.length}`);
    }
    if (sets.length === 0) throw badRequest("لا توجد حقول للتحديث", "nothing_to_update");
    params.push(id);
    await db.query(`UPDATE cms_banners SET ${sets.join(", ")} WHERE id = $${params.length} AND deleted_at IS NULL`, params);
    return { ok: true };
  });
}

/**
 * coupons/coupons.routes.ts — /api/v1/coupons/*
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import type { CouponsService } from "./coupons.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const ValidateBody = z.object({
  code: z.string().min(1).max(30),
  items: z.array(z.object({ productId: z.string().min(1).max(64), quantity: z.number().int().min(1).max(999) })).min(1),
  phone: z.string().max(20).nullable().optional(),
});

const CouponFields = z.object({
  code: z.string().min(3).max(20),
  type: z.enum(["percentage", "fixed", "free_shipping"]),
  description: z.string().max(500).optional(),
  discountValue: z.number().positive().max(1_000_000_000_000),
  startAt: z.number().int().nullable().optional(),
  expiresAt: z.number().int().nullable().optional(),
  maxUses: z.number().int().min(1).nullable().optional(),
  usesPerCustomer: z.number().int().min(1).nullable().optional(),
  minOrderAmount: z.number().int().min(0).nullable().optional(),
  maxDiscount: z.number().int().min(0).nullable().optional(),
  active: z.boolean(),
  appliesTo: z.enum(["all", "categories", "products"]),
  categoryIds: z.array(z.string()).max(100).optional(),
  productIds: z.array(z.string()).max(500).optional(),
  customerLimit: z.enum(["everyone", "first_order", "returning", "vip"]),
});

const UpdateBody = CouponFields.extend({ id: z.string().min(1).max(64) });

export function registerCouponsRoutes(
  app: FastifyInstance,
  deps: { coupons: CouponsService; authMiddleware: AuthMiddleware },
): void {
  const { coupons, authMiddleware } = deps;

  app.post("/validate", async (request) => {
    const body = validate(ValidateBody, request.body);
    return coupons.validatePreview(body.code, body.items, body.phone ?? null);
  });

  app.get("/", { preHandler: authMiddleware.requirePermission("coupons.read") }, async () => coupons.list());

  app.get("/stats", { preHandler: authMiddleware.requirePermission("coupons.read") }, async () => coupons.stats());

  app.post("/", { preHandler: authMiddleware.requirePermission("coupons.create") }, async (request) => {
    const body = validate(CouponFields, request.body);
    return coupons.create(body);
  });

  app.patch("/:id", { preHandler: authMiddleware.requirePermission("coupons.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(CouponFields, request.body);
    await coupons.update(id, body);
    return { ok: true };
  });

  app.patch("/:id/toggle", { preHandler: authMiddleware.requirePermission("coupons.update") }, async (request) => {
    const { id } = request.params as { id: string };
    return coupons.toggleActive(id);
  });

  app.delete("/:id", { preHandler: authMiddleware.requirePermission("coupons.delete") }, async (request) => {
    const { id } = request.params as { id: string };
    await coupons.remove(id);
    return { ok: true };
  });
}

/**
 * products/products.routes.ts — /api/v1/products/*
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
import { notFound } from "../common/errors.js";
import type { ProductsService } from "./products.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const ProductBody = z.object({
  name_ar: z.string().min(1).max(200),
  name_en: z.string().max(200).optional().nullable(),
  brand: z.string().max(100).optional().nullable(),
  category: z.string().max(100).optional().nullable(),
  condition: z.string().max(40).optional().nullable(),
  sku: z.string().max(80).optional().nullable(),
  price: z.number().int().min(0).max(1_000_000_000_000),
  old_price: z.number().int().min(0).max(1_000_000_000_000).optional().nullable(),
  stock_quantity: z.number().int().min(0).max(1_000_000).optional(),
  low_stock_threshold: z.number().int().min(0).max(1_000_000).optional().nullable(),
  warranty: z.string().max(200).optional().nullable(),
  warranty_months: z.number().int().min(1).max(120).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  specs: z.array(z.unknown()).max(200).optional(),
  features: z.array(z.unknown()).max(200).optional(),
  featured: z.boolean().optional(),
  is_available: z.boolean().optional(),
});

export function registerProductsRoutes(
  app: FastifyInstance,
  deps: { products: ProductsService; authMiddleware: AuthMiddleware },
): void {
  const { products, authMiddleware } = deps;

  app.get("/", async (request) => {
    const { offset, limit } = parsePagination(request.query as { offset?: unknown; limit?: unknown });
    const q = request.query as { search?: string; category?: string; featured?: string };
    const featured = q.featured === "true" ? true : q.featured === "false" ? false : undefined;
    return products.list({ search: q.search, category: q.category, featured, offset, limit });
  });

  app.get("/:id", async (request) => {
    const { id } = request.params as { id: string };
    const product = await products.getById(id);
    if (!product) throw notFound("المنتج غير موجود", "product_not_found");
    return product;
  });

  app.post("/", { preHandler: authMiddleware.requirePermission("products.create") }, async (request) => {
    const body = validate(ProductBody, request.body);
    return products.create(body as unknown as Record<string, unknown>);
  });

  app.patch("/:id", { preHandler: authMiddleware.requirePermission("products.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(ProductBody.partial(), request.body);
    return products.update(id, body as unknown as Record<string, unknown>);
  });

  app.delete("/:id", { preHandler: authMiddleware.requirePermission("products.delete") }, async (request) => {
    const { id } = request.params as { id: string };
    await products.remove(id);
    return { ok: true };
  });
}

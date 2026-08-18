/**
 * customers/customers.routes.ts — /api/v1/customers/*
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
import type { CustomersService } from "./customers.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const UpdateNotesBody = z.object({ notes: z.string().max(2000).nullable().optional() });

export function registerCustomersRoutes(
  app: FastifyInstance,
  deps: { customers: CustomersService; authMiddleware: AuthMiddleware },
): void {
  const { customers, authMiddleware } = deps;

  app.get("/", { preHandler: authMiddleware.requirePermission("customers.read") }, async (request) => {
    const { offset, limit } = parsePagination(request.query as { offset?: unknown; limit?: unknown });
    const q = request.query as { search?: string; tier?: string; sort?: string };
    return customers.list({ search: q.search, tier: q.tier, sort: q.sort, offset, limit });
  });

  app.get("/stats", { preHandler: authMiddleware.requirePermission("customers.read") }, async () => customers.stats());

  app.get("/:id", { preHandler: authMiddleware.requirePermission("customers.read") }, async (request) => {
    const { id } = request.params as { id: string };
    return customers.getById(id);
  });

  app.patch("/:id/notes", { preHandler: authMiddleware.requirePermission("customers.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(UpdateNotesBody, request.body);
    await customers.updateNotes(id, body.notes ?? null, request.auth.user!.id);
    return { ok: true };
  });
}

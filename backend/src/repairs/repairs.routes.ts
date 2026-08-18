/**
 * repairs/repairs.routes.ts — /api/v1/repairs/*
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
import type { RepairsService, RepairStatus } from "./repairs.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const RepairStatusSchema = z.enum([
  "received", "waiting_inspection", "inspection_complete", "waiting_approval",
  "waiting_parts", "under_repair", "quality_check", "ready_pickup", "delivered", "cancelled",
]);

const CreateRepairBody = z.object({
  customerName: z.string().min(1).max(120),
  customerPhone: z.string().min(6).max(20),
  altPhone: z.string().max(20).optional(),
  governorate: z.string().min(1).max(80),
  city: z.string().min(1).max(80),
  customerAddress: z.string().min(1).max(300),
  preferredContact: z.string().max(80).optional(),
  preferredPickup: z.string().max(80).optional(),
  preferredDate: z.string().max(30).optional(),
  deviceType: z.string().min(1).max(40),
  deviceBrand: z.string().min(1).max(80),
  deviceModel: z.string().min(1).max(120),
  deviceColor: z.string().max(40).optional(),
  deviceSerial: z.string().max(100).optional(),
  deviceImei: z.string().max(40).optional(),
  deviceWarrantyStatus: z.string().max(40).optional(),
  devicePurchaseDate: z.string().max(30).optional(),
  problemCategory: z.string().min(1).max(80),
  problemDescription: z.string().min(1).max(3000),
  problemAccessories: z.array(z.string()).max(50).optional(),
  notes: z.string().max(2000).optional(),
});

const UpdateRepairBody = z.object({
  status: RepairStatusSchema.optional(),
  estimatedCost: z.number().int().min(0).max(1_000_000_000_000).nullable().optional(),
  finalCost: z.number().int().min(0).max(1_000_000_000_000).nullable().optional(),
  technicianNotes: z.string().max(3000).optional(),
  internalNotes: z.string().max(3000).optional(),
  costBreakdown: z.array(z.object({ label: z.string(), amount: z.number().int().min(0) })).max(100).optional(),
  partsUsed: z.array(z.object({ name: z.string(), quantity: z.number().int().min(0), unitPrice: z.number().int().min(0) })).max(100).optional(),
});

const AssignBody = z.object({ technicianId: z.string().min(1).max(64).nullable().optional() });

export function registerRepairsRoutes(
  app: FastifyInstance,
  deps: { repairs: RepairsService; authMiddleware: AuthMiddleware },
): void {
  const { repairs, authMiddleware } = deps;

  app.post("/", async (request) => {
    const body = validate(CreateRepairBody, request.body);
    return repairs.create(body, { ip: request.clientIp });
  });

  app.get("/", { preHandler: authMiddleware.requirePermission("repairs.read") }, async (request) => {
    const { offset, limit } = parsePagination(request.query as { offset?: unknown; limit?: unknown });
    const q = request.query as { search?: string; status?: string };
    const status = q.status && RepairStatusSchema.safeParse(q.status).success ? (q.status as RepairStatus) : undefined;
    return repairs.list({ search: q.search, status, offset, limit });
  });

  app.get("/stats", { preHandler: authMiddleware.requirePermission("repairs.read") }, async () => repairs.stats());

  app.get("/:id", { preHandler: authMiddleware.requirePermission("repairs.read") }, async (request) => {
    const { id } = request.params as { id: string };
    return repairs.getById(id);
  });

  app.patch("/:id", { preHandler: authMiddleware.requirePermission("repairs.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(UpdateRepairBody, request.body);
    return repairs.update(id, body, request.auth.user!.id);
  });

  app.patch("/:id/assign", { preHandler: authMiddleware.requirePermission("repairs.assign") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(AssignBody, request.body);
    await repairs.assign(id, body.technicianId ?? null, request.auth.user!.id);
    return { ok: true };
  });
}

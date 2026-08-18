/**
 * installments/installments.routes.ts — /api/v1/installments/*
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
import type { InstallmentsService, InstallmentStatus } from "./installments.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";

const InstallmentStatusSchema = z.enum(["pending", "approved", "rejected", "completed", "needs_docs"]);

const CreateInstallmentBody = z.object({
  customerName: z.string().min(1).max(120),
  customerPhone: z.string().min(6).max(20),
  province: z.string().min(1).max(80),
  city: z.string().min(1).max(80),
  customerAddress: z.string().min(1).max(300),
  nationalId: z.string().min(1).max(30),
  job: z.string().min(1).max(120),
  monthlySalary: z.number().int().min(0).max(1_000_000_000_000),
  employer: z.string().min(1).max(120),
  productId: z.string().max(64).optional(),
  productName: z.string().min(1).max(200),
  productPrice: z.number().int().min(0).max(1_000_000_000_000),
  downPayment: z.number().int().min(0).max(1_000_000_000_000),
  months: z.union([z.literal(6), z.literal(12), z.literal(18), z.literal(24)]),
  monthlyPayment: z.number().int().min(0).max(1_000_000_000_000),
  notes: z.string().max(2000).optional(),
});

const UpdateInstallmentBody = z.object({
  status: InstallmentStatusSchema.optional(),
  notes: z.string().max(2000).optional(),
  internalNotes: z.string().max(2000).optional(),
});

const AssignBody = z.object({ assignedTo: z.string().min(1).max(64).nullable().optional() });

export function registerInstallmentsRoutes(
  app: FastifyInstance,
  deps: { installments: InstallmentsService; authMiddleware: AuthMiddleware },
): void {
  const { installments, authMiddleware } = deps;

  app.post("/", async (request) => {
    const body = validate(CreateInstallmentBody, request.body);
    return installments.create(body, { ip: request.clientIp });
  });

  app.get("/", { preHandler: authMiddleware.requirePermission("installments.read") }, async (request) => {
    const { offset, limit } = parsePagination(request.query as { offset?: unknown; limit?: unknown });
    const q = request.query as { search?: string; status?: string };
    const status = q.status && InstallmentStatusSchema.safeParse(q.status).success ? (q.status as InstallmentStatus) : undefined;
    return installments.list({ search: q.search, status, offset, limit });
  });

  app.get("/stats", { preHandler: authMiddleware.requirePermission("installments.read") }, async () => installments.stats());

  app.get("/:id", { preHandler: authMiddleware.requirePermission("installments.read") }, async (request) => {
    const { id } = request.params as { id: string };
    return installments.getById(id);
  });

  app.patch("/:id", { preHandler: authMiddleware.requirePermission("installments.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(UpdateInstallmentBody, request.body);
    return installments.update(id, body, request.auth.user!.id);
  });

  app.patch("/:id/assign", { preHandler: authMiddleware.requirePermission("installments.assign") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(AssignBody, request.body);
    await installments.assign(id, body.assignedTo ?? null, request.auth.user!.id);
    return { ok: true };
  });
}

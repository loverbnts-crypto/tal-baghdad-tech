/**
 * warranties/warranties.routes.ts — /api/v1/warranties/*
 *
 * Public:
 *   POST /warranties/lookup — { warrantyNumber?, phone, invoiceNumber? }.
 *     The certificate is NEVER returned from the warrantyNumber alone —
 *     the exact phone stored on it must be proven server-side.
 *
 * Staff:
 *   GET    /warranties                     (warranties.read)
 *   GET    /warranties/stats               (warranties.read)
 *   GET    /warranties/:id                 (warranties.read)
 *   PATCH  /warranties/:id                 (warranties.update)
 *   POST   /warranties/:id/claims          (warranties.update)
 *   PATCH  /warranties/claims/:id/status   (warranties.update — employees only
 *                                           on claims assigned to them)
 *   PATCH  /warranties/claims/:id/assign   (warranties.assign)
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
import type { WarrantiesService, WarrantyStatus } from "./warranties.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";
import type { AuditService } from "../audit/audit.service.js";

const LookupBody = z.object({
  warrantyNumber: z.string().max(30).optional(),
  phone: z.string().min(1).max(20),
  invoiceNumber: z.string().max(30).optional(),
});

const UpdateInfoBody = z.object({
  serialNumber: z.string().max(100).optional(),
  notes: z.string().max(2000).optional(),
  terms: z.string().max(4000).optional(),
});

const CreateClaimBody = z.object({
  issue: z.string().min(1).max(2000),
  assignedTo: z.string().min(1).max(64).nullable().optional(),
});

const UpdateClaimStatusBody = z.object({
  status: z.enum(["pending", "approved", "rejected", "repaired", "replaced", "closed"]),
  diagnosis: z.string().max(2000).optional(),
  resolution: z.string().max(2000).optional(),
  repairType: z.enum(["repair", "replace"]).optional(),
  note: z.string().max(2000).optional(),
});

const AssignClaimBody = z.object({ assignedTo: z.string().min(1).max(64).nullable().optional() });

const WARRANTY_STATUSES: WarrantyStatus[] = ["active", "expiring_soon", "expired", "void"];

export function registerWarrantiesRoutes(
  app: FastifyInstance,
  deps: { warranties: WarrantiesService; authMiddleware: AuthMiddleware; audit: AuditService },
): void {
  const { warranties, authMiddleware, audit } = deps;

  app.post("/lookup", async (request) => {
    const body = validate(LookupBody, request.body);
    const result = await warranties.lookup(body);
    await audit.write({
      actorUserId: request.auth?.user?.id ?? null,
      action: "warranty.lookup",
      resource: "warranties",
      details: { warrantyNumber: (body.warrantyNumber ?? "").trim().toUpperCase(), found: true },
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return result;
  });

  app.get("/", { preHandler: authMiddleware.requirePermission("warranties.read") }, async (request) => {
    const { offset, limit } = parsePagination(request.query as { offset?: unknown; limit?: unknown });
    const q = request.query as { search?: string; status?: string; brand?: string };
    const status = q.status && (WARRANTY_STATUSES as string[]).includes(q.status) ? (q.status as WarrantyStatus) : undefined;
    return warranties.list({ search: q.search, status, brand: q.brand, offset, limit });
  });

  app.get("/stats", { preHandler: authMiddleware.requirePermission("warranties.read") }, async () => warranties.stats());

  app.get("/:id", { preHandler: authMiddleware.requirePermission("warranties.read") }, async (request) => {
    const { id } = request.params as { id: string };
    return warranties.getById(id);
  });

  app.patch("/:id", { preHandler: authMiddleware.requirePermission("warranties.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(UpdateInfoBody, request.body);
    await warranties.updateWarrantyInfo(id, body, request.auth.user!.id);
    return { ok: true };
  });

  app.post("/:id/claims", { preHandler: authMiddleware.requirePermission("warranties.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(CreateClaimBody, request.body);
    const result = await warranties.createClaim(id, body.issue, body.assignedTo ?? null, request.auth.user!.id);
    await audit.write({
      actorUserId: request.auth.user!.id,
      action: "warranty.claim_create",
      resource: "warranties",
      resourceId: id,
      details: { claimNumber: result.claimNumber },
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return result;
  });

  app.patch("/claims/:id/status", { preHandler: authMiddleware.requirePermission("warranties.update") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(UpdateClaimStatusBody, request.body);
    const actor = request.auth.user!;
    await warranties.updateClaimStatus(id, body, actor.id, actor.role);
    return { ok: true };
  });

  app.patch("/claims/:id/assign", { preHandler: authMiddleware.requirePermission("warranties.assign") }, async (request) => {
    const { id } = request.params as { id: string };
    const body = validate(AssignClaimBody, request.body);
    await warranties.assignClaim(id, body.assignedTo ?? null, request.auth.user!.id);
    return { ok: true };
  });
}

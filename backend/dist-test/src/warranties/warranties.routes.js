import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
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
const WARRANTY_STATUSES = ["active", "expiring_soon", "expired", "void"];
export function registerWarrantiesRoutes(app, deps) {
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
        const { offset, limit } = parsePagination(request.query);
        const q = request.query;
        const status = q.status && WARRANTY_STATUSES.includes(q.status) ? q.status : undefined;
        return warranties.list({ search: q.search, status, brand: q.brand, offset, limit });
    });
    app.get("/stats", { preHandler: authMiddleware.requirePermission("warranties.read") }, async () => warranties.stats());
    app.get("/:id", { preHandler: authMiddleware.requirePermission("warranties.read") }, async (request) => {
        const { id } = request.params;
        return warranties.getById(id);
    });
    app.patch("/:id", { preHandler: authMiddleware.requirePermission("warranties.update") }, async (request) => {
        const { id } = request.params;
        const body = validate(UpdateInfoBody, request.body);
        await warranties.updateWarrantyInfo(id, body, request.auth.user.id);
        return { ok: true };
    });
    app.post("/:id/claims", { preHandler: authMiddleware.requirePermission("warranties.update") }, async (request) => {
        const { id } = request.params;
        const body = validate(CreateClaimBody, request.body);
        const result = await warranties.createClaim(id, body.issue, body.assignedTo ?? null, request.auth.user.id);
        await audit.write({
            actorUserId: request.auth.user.id,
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
        const { id } = request.params;
        const body = validate(UpdateClaimStatusBody, request.body);
        const actor = request.auth.user;
        await warranties.updateClaimStatus(id, body, actor.id, actor.role);
        return { ok: true };
    });
    app.patch("/claims/:id/assign", { preHandler: authMiddleware.requirePermission("warranties.assign") }, async (request) => {
        const { id } = request.params;
        const body = validate(AssignClaimBody, request.body);
        await warranties.assignClaim(id, body.assignedTo ?? null, request.auth.user.id);
        return { ok: true };
    });
}

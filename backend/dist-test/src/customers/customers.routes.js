import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
const UpdateNotesBody = z.object({ notes: z.string().max(2000).nullable().optional() });
export function registerCustomersRoutes(app, deps) {
    const { customers, authMiddleware } = deps;
    app.get("/", { preHandler: authMiddleware.requirePermission("customers.read") }, async (request) => {
        const { offset, limit } = parsePagination(request.query);
        const q = request.query;
        return customers.list({ search: q.search, tier: q.tier, sort: q.sort, offset, limit });
    });
    app.get("/stats", { preHandler: authMiddleware.requirePermission("customers.read") }, async () => customers.stats());
    app.get("/:id", { preHandler: authMiddleware.requirePermission("customers.read") }, async (request) => {
        const { id } = request.params;
        return customers.getById(id);
    });
    app.patch("/:id/notes", { preHandler: authMiddleware.requirePermission("customers.update") }, async (request) => {
        const { id } = request.params;
        const body = validate(UpdateNotesBody, request.body);
        await customers.updateNotes(id, body.notes ?? null, request.auth.user.id);
        return { ok: true };
    });
}

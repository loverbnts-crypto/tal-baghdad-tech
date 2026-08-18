/**
 * users/users.routes.ts — /api/v1/users/*
 *
 * GET /users/me — the signed-in user's own profile (auth required). No
 * endpoint here exposes another user's data.
 */
import type { FastifyInstance } from "fastify";
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import type { AuthMiddleware } from "../middleware/auth.js";

interface MeRow {
  id: string;
  email: string | null;
  name: string | null;
  email_verified_at: number | null;
  created_at: number | null;
}

export function registerUsersRoutes(
  app: FastifyInstance,
  deps: { db: Db; authMiddleware: AuthMiddleware },
): void {
  const { db, authMiddleware } = deps;

  app.get("/me", { preHandler: authMiddleware.requireAuth() }, async (request) => {
    const userId = request.auth.user!.id;
    const rows = await db.query(
      `SELECT id, email, name, email_verified_at, created_at FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [userId],
    );
    const user = apiRows<MeRow>(rows)[0];
    return {
      id: user?.id ?? userId,
      email: user?.email ?? null,
      name: user?.name ?? null,
      role: request.auth.user!.role,
      suspendedAt: request.auth.user!.suspendedAt,
      createdAt: user?.created_at ?? null,
    };
  });
}

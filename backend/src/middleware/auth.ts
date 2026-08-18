/**
 * middleware/auth.ts — authentication + authorization for every request.
 *
 * Authentication (who you are):
 *   reads the httpOnly session cookie → validates the session server-side →
 *   resolves the user (role + suspension FRESH from the DB on every
 *   request — a suspended employee with an old valid session is detected
 *   here, not only at login).
 *
 * Authorization (what you may do):
 *   request.auth.permissions (Set of granted permission keys) is attached in
 *   the same pass; preHandlers below enforce them. Role/permission state is
 *   NEVER read from the client.
 */
import type { FastifyReply, FastifyRequest } from "fastify";
import { forbidden, unauthorized } from "../common/errors.js";
import { resolveUserAuth, loadEffectivePermissions, type AuthUser, isStaffRole } from "../rbac/permissions.service.js";
import type { Db } from "../common/db.js";
import { SESSION_COOKIE, type SessionsService } from "../auth/sessions.service.js";

declare module "fastify" {
  interface FastifyRequest {
    auth: {
      user: AuthUser | null;
      permissions: Set<string>;
      sections: string[];
    };
  }
}

export interface AuthMiddleware {
  /** onRequest hook: attach request.auth (no 401 — optional auth). */
  optional(): (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  /** onRequest hook: 401 when no valid session. */
  required(): (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  /** preHandler: 401 when unauthenticated. */
  requireAuth(): (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  /** preHandler: 403 unless the user has ALL given permissions and is an
   *  ACTIVE staff member (suspended staff are always rejected here, even
   *  with a valid old session). */
  requirePermission(...permissions: string[]): (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  /** preHandler: 403 unless the user is an ACTIVE Super Admin. */
  requireSuperAdmin(): (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
}

export function createAuthMiddleware(db: Db, sessions: SessionsService): AuthMiddleware {
  const loadForRequest = async (request: FastifyRequest, reply: FastifyReply) => {
    const token = request.cookies?.[SESSION_COOKIE];
    if (!token) return null;
    const validated = await sessions.validate(token);
    if (!validated) return null;
    const user = await resolveUserAuth(db, validated.session.user_id);
    if (!user) return null;
    const effective = await loadEffectivePermissions(db, user);
    // Session rotation: hand the client the fresh token.
    if (validated.rotatedToken) {
      sessions.setSessionCookie(reply, validated.rotatedToken, 86_400 * 30);
    }
    return { user, permissions: effective };
  };

  const attach = async (request: FastifyRequest, reply: FastifyReply, requireAuth: boolean) => {
    const loaded = await loadForRequest(request, reply);
    if (!loaded) {
      request.auth = { user: null, permissions: new Set(), sections: [] };
      if (requireAuth) throw unauthorized();
      return;
    }
    request.auth = {
      user: loaded.user,
      permissions: loaded.permissions.permissions,
      sections: loaded.permissions.sections,
    };
  };

  return {
    optional: () => async (request, reply) => {
      await attach(request, reply, false);
    },
    required: () => async (request, reply) => {
      await attach(request, reply, true);
    },
    requireAuth: () => async (request) => {
      if (!request.auth?.user) throw unauthorized();
    },
    requirePermission: (...permissions) => async (request) => {
      const { user, permissions: granted } = request.auth ?? { user: null, permissions: new Set() };
      if (!user) throw unauthorized();
      if (isStaffRole(user.role) && user.suspendedAt !== null) {
        throw forbidden("حسابك موقوف مؤقتاً — تواصل مع الإدارة", "suspended");
      }
      for (const permission of permissions) {
        if (!granted.has(permission)) {
          throw forbidden("غير مصرح — صلاحية غير كافية لهذه العملية", "missing_permission");
        }
      }
    },
    requireSuperAdmin: () => async (request) => {
      const { user } = request.auth ?? { user: null };
      if (!user) throw unauthorized();
      if (user.suspendedAt !== null) throw forbidden("حسابك موقوف مؤقتاً — تواصل مع الإدارة", "suspended");
      if (user.role !== "super_admin") throw forbidden("غير مصرح — هذه العملية للمدير العام فقط", "super_admin_required");
    },
  };
}

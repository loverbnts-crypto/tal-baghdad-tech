import { forbidden, unauthorized } from "../common/errors.js";
import { resolveUserAuth, loadEffectivePermissions, isStaffRole } from "../rbac/permissions.service.js";
import { SESSION_COOKIE } from "../auth/sessions.service.js";
export function createAuthMiddleware(db, sessions) {
    const loadForRequest = async (request, reply) => {
        const token = request.cookies?.[SESSION_COOKIE];
        if (!token)
            return null;
        const validated = await sessions.validate(token);
        if (!validated)
            return null;
        const user = await resolveUserAuth(db, validated.session.user_id);
        if (!user)
            return null;
        const effective = await loadEffectivePermissions(db, user);
        // Session rotation: hand the client the fresh token.
        if (validated.rotatedToken) {
            sessions.setSessionCookie(reply, validated.rotatedToken, 86_400 * 30);
        }
        return { user, permissions: effective };
    };
    const attach = async (request, reply, requireAuth) => {
        const loaded = await loadForRequest(request, reply);
        if (!loaded) {
            request.auth = { user: null, permissions: new Set(), sections: [] };
            if (requireAuth)
                throw unauthorized();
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
            if (!request.auth?.user)
                throw unauthorized();
        },
        requirePermission: (...permissions) => async (request) => {
            const { user, permissions: granted } = request.auth ?? { user: null, permissions: new Set() };
            if (!user)
                throw unauthorized();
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
            if (!user)
                throw unauthorized();
            if (user.suspendedAt !== null)
                throw forbidden("حسابك موقوف مؤقتاً — تواصل مع الإدارة", "suspended");
            if (user.role !== "super_admin")
                throw forbidden("غير مصرح — هذه العملية للمدير العام فقط", "super_admin_required");
        },
    };
}

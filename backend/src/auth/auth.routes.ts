/**
 * auth/auth.routes.ts — /api/v1/auth/*
 *
 * All handlers validate input with Zod, call the auth service, and set the
 * session cookie ONLY via the sessions service (httpOnly, SameSite, Secure).
 * Session tokens never appear in JSON bodies.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { forbidden } from "../common/errors.js";
import { isStaffRole } from "../rbac/permissions.service.js";
import type { AuthService } from "./auth.service.js";
import type { MfaService } from "./mfa.service.js";
import type { SessionsService } from "./sessions.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";
import type { AuditService } from "../audit/audit.service.js";

const LoginBody = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

const MfaVerifyBody = z.object({
  challengeToken: z.string().min(10).max(200),
  code: z.string().regex(/^\d{6}$/),
});

const OtpRequestBody = z.object({ email: z.string().trim().toLowerCase().email() });
const OtpVerifyBody = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/),
});

const ChangePasswordBody = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
});

const MfaConfirmBody = z.object({ code: z.string().regex(/^\d{6}$/) });
const MfaDisableBody = z.object({ codeOrRecovery: z.string().min(6).max(64) });

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    auth: AuthService;
    mfa: MfaService;
    sessions: SessionsService;
    authMiddleware: AuthMiddleware;
    audit: AuditService;
    mfaIssuer: string;
  },
): void {
  const { auth, mfa, sessions, authMiddleware, audit, mfaIssuer } = deps;

  app.post("/login", async (request, reply) => {
    const body = validate(LoginBody, request.body);
    const result = await auth.login(body, { ip: request.clientIp, userAgent: request.clientUserAgent });
    if (result.kind === "mfa_required") {
      await audit.write({
        actorUserId: result.user.id,
        action: "login.mfa_challenge",
        resource: "auth",
        ip: request.clientIp,
        userAgent: request.clientUserAgent,
      });
      return { user: result.user, mfaRequired: true, challengeToken: result.challengeToken };
    }
    sessions.setSessionCookie(reply, result.token, 86_400 * 30);
    await audit.write({
      actorUserId: result.user.id,
      action: "login.password",
      resource: "auth",
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return { user: result.user, mfaRequired: false };
  });

  app.post("/mfa/verify", async (request, reply) => {
    const body = validate(MfaVerifyBody, request.body);
    const result = await auth.verifyMfaChallenge(body, { ip: request.clientIp, userAgent: request.clientUserAgent });
    sessions.setSessionCookie(reply, result.token, 86_400 * 30);
    await audit.write({
      actorUserId: result.user.id,
      action: "login.mfa",
      resource: "auth",
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return { user: result.user, mfaRequired: false };
  });

  app.post("/staff/otp/request", async (request) => {
    const body = validate(OtpRequestBody, request.body);
    const result = await auth.staffOtpRequest(body, { ip: request.clientIp, userAgent: request.clientUserAgent });
    return { ok: true, expiresAt: result.expiresAt, resendAfterSeconds: result.resendAfterSeconds };
  });

  app.post("/staff/otp/verify", async (request, reply) => {
    const body = validate(OtpVerifyBody, request.body);
    const result = await auth.staffOtpVerify(body, { ip: request.clientIp, userAgent: request.clientUserAgent });
    sessions.setSessionCookie(reply, result.token, 86_400 * 30);
    await audit.write({
      actorUserId: result.user.id,
      action: "login.staff_otp",
      resource: "auth",
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return { user: result.user };
  });

  app.post("/logout", { preHandler: authMiddleware.requireAuth() }, async (request, reply) => {
    const token = request.cookies?.tb_session ?? null;
    await auth.logout(token);
    sessions.clearSessionCookie(reply);
    if (request.auth?.user) {
      await audit.write({
        actorUserId: request.auth.user.id,
        action: "logout",
        resource: "auth",
        ip: request.clientIp,
        userAgent: request.clientUserAgent,
      });
    }
    return { ok: true };
  });

  app.get("/me", { preHandler: authMiddleware.requireAuth() }, async (request) => {
    const { user, permissions, sections } = request.auth;
    return {
      user: {
        id: user!.id,
        email: user!.email,
        name: user!.name,
        role: user!.role,
        suspendedAt: user!.suspendedAt,
      },
      permissions: [...permissions],
      sections,
    };
  });

  app.post("/change-password", { preHandler: authMiddleware.requireAuth() }, async (request) => {
    const body = validate(ChangePasswordBody, request.body);
    const token = request.cookies?.tb_session ?? null;
    await auth.changePassword(request.auth!.user!.id, body, token);
    return { ok: true };
  });

  // --- MFA self-service (staff accounts) ---------------------------------

  // Any ACTIVE staff member may protect their own account with MFA.
  app.post("/mfa/enroll", { preHandler: authMiddleware.requireAuth() }, async (request) => {
    const user = request.auth!.user!;
    if (!isStaffRole(user.role)) throw forbidden("المصادقة الثنائية للموظفين فقط", "mfa_staff_only");
    if (user.suspendedAt !== null) throw forbidden("حسابك موقوف مؤقتاً — تواصل مع الإدارة", "suspended");
    const email = user.email ?? user.id;
    const result = await mfa.enroll(user.id, email, mfaIssuer);
    return result;
  });

  app.post("/mfa/confirm", { preHandler: authMiddleware.requireAuth() }, async (request) => {
    const body = validate(MfaConfirmBody, request.body);
    await mfa.confirm(request.auth!.user!.id, body.code);
    return { ok: true };
  });

  app.post("/mfa/disable", { preHandler: authMiddleware.requireAuth() }, async (request) => {
    const body = validate(MfaDisableBody, request.body);
    await mfa.disable(request.auth!.user!.id, body.codeOrRecovery);
    return { ok: true };
  });

  app.get("/mfa/status", { preHandler: authMiddleware.requireAuth() }, async (request) => {
    const enabled = await mfa.isEnabled(request.auth!.user!.id);
    return { enabled };
  });
}

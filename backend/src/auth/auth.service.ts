/**
 * auth/auth.service.ts — the authentication flows.
 *
 *  - login(): email + password (Argon2id verify) → optional MFA challenge →
 *    session. Failed attempts are written to the login_attempts ledger and
 *    the caller is throttled after a threshold (brute-force protection).
 *  - staffOtpRequest() / staffOtpVerify(): staff-only OTP login. The email
 *    must belong to an ACTIVE staff account (super_admin / admin /
 *    employee, NOT suspended) — a suspended account can never request NOR
 *    redeem a code, even one that leaked. Codes are stored hashed
 *    (SHA-256), single-use, expiring, attempt-limited, resend-throttled.
 *  - logout(): revokes the current session.
 *  - changePassword(): verifies the current password first, then rotates the
 *    hash and revokes every other session.
 */
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import { badRequest, forbidden, unauthorized } from "../common/errors.js";
import { isValidNormalizedPhone } from "../common/phones.js";
import { sha256Hex, timingSafeEqualHex } from "../security/hash.js";
import { passwords } from "../security/passwords.js";
import { randomOtpCode } from "../security/random.js";
import { resolveUserAuth, type AuthUser } from "../rbac/permissions.service.js";
import type { Mailer } from "./mailer.js";
import type { SessionsService } from "./sessions.service.js";
import type { MfaService } from "./mfa.service.js";
import type { Env } from "../config/env.js";

export interface AuthContext {
  ip: string | null;
  userAgent: string | null;
}

export interface AuthService {
  login(args: { email: string; password: string }, ctx: AuthContext): Promise<
    | { kind: "session"; user: AuthUser; token: string }
    | { kind: "mfa_required"; user: AuthUser; challengeToken: string }
  >;
  verifyMfaChallenge(args: { challengeToken: string; code: string }, ctx: AuthContext): Promise<{ user: AuthUser; token: string }>;
  staffOtpRequest(args: { email: string }, ctx: AuthContext): Promise<{ expiresAt: number; resendAfterSeconds: number }>;
  staffOtpVerify(args: { email: string; code: string }, ctx: AuthContext): Promise<{ user: AuthUser; token: string }>;
  logout(token: string | null): Promise<void>;
  changePassword(userId: string, args: { currentPassword: string; newPassword: string }, token: string | null): Promise<void>;
}

// --- brute-force protection ------------------------------------------------

const LOGIN_MAX_FAILURES = 5;
const LOGIN_WINDOW_MS = 15 * 60_000;

/** Count failures for a key in the window; if ≥ threshold, block. */
async function enforceLoginAttempts(db: Db, key: string, ip: string | null): Promise<void> {
  const rows = await db.query<{ c: number }>(
    `SELECT count(*)::int AS c FROM login_attempts
     WHERE key = $1 AND succeeded = false AND created_at > now() - ($2 || ' minutes')::interval`,
    [key, String(LOGIN_WINDOW_MS / 60_000)],
  );
  if ((rows[0]?.c ?? 0) >= LOGIN_MAX_FAILURES) {
    throw forbidden("محاولات دخول كثيرة خاطئة — حاول مرة أخرى بعد قليل", "login_blocked");
  }
}

async function recordLoginAttempt(db: Db, key: string, ip: string | null, succeeded: boolean): Promise<void> {
  await db.query(
    `INSERT INTO login_attempts (key, kind, ip, succeeded) VALUES ($1, 'password', $2::inet, $3)`,
    [key, ip, succeeded],
  );
}

// --- challenge store (single-instance) -------------------------------------
// The MFA "pending login" state lives in memory with a TTL. For a
// multi-instance deployment this must move to a shared store (Redis or a
// DB table); documented in README.
class ChallengeStore {
  private readonly map = new Map<string, { userId: string; expiresAt: number }>();

  create(userId: string): string {
    const token = sha256Hex(`${userId}:${randomOtpCode()}:${Date.now()}`);
    this.map.set(token, { userId, expiresAt: Date.now() + 10 * 60_000 });
    return token;
  }

  consume(token: string): string | null {
    const entry = this.map.get(token);
    if (!entry) return null;
    this.map.delete(token);
    if (Date.now() > entry.expiresAt) return null;
    return entry.userId;
  }
}

export function createAuthService(deps: {
  db: Db;
  sessions: SessionsService;
  mfa: MfaService;
  mailer: Mailer;
  env: Env;
}): AuthService {
  const { db, sessions, mfa, mailer, env } = deps;
  const challenges = new ChallengeStore();

  const normalizeEmail = (raw: string) => raw.trim().toLowerCase();

  const findUserByEmail = async (email: string): Promise<{ id: string; email: string | null; password_hash: string | null } | null> => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT id, email, password_hash FROM users WHERE email = $1 AND deleted_at IS NULL`,
      [email],
    );
    return apiRows<{ id: string; email: string | null; password_hash: string | null }>(rows)[0] ?? null;
  };

  const issueSession = async (user: AuthUser, ctx: AuthContext): Promise<string> => {
    const token = await sessions.create(user.id, ctx);
    if (user.email) {
      await db.query(`UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1`, [user.id]);
    }
    return token;
  };

  return {
    async login({ email, password }, ctx) {
      const clean = normalizeEmail(email);
      const key = clean || ctx.ip || "unknown";
      await enforceLoginAttempts(db, key, ctx.ip);

      const account = await findUserByEmail(clean);
      // Same generic error for unknown account vs wrong password (no
      // account enumeration through this endpoint).
      const generic = unauthorized("البريد الإلكتروني أو كلمة المرور غير صحيحة", "invalid_credentials");
      if (!account || !account.password_hash) {
        await recordLoginAttempt(db, key, ctx.ip, false);
        throw generic;
      }

      const ok = await passwords.verify(account.password_hash, password);
      if (!ok) {
        await recordLoginAttempt(db, key, ctx.ip, false);
        throw generic;
      }

      await recordLoginAttempt(db, key, ctx.ip, true);
      const user = await resolveUserAuth(db, account.id);
      if (!user) throw unauthorized();

      // MFA challenge when enabled (staff accounts).
      if (await mfa.isEnabled(user.id)) {
        return { kind: "mfa_required", user, challengeToken: challenges.create(user.id) };
      }

      const token = await issueSession(user, ctx);
      return { kind: "session", user, token };
    },

    async verifyMfaChallenge({ challengeToken, code }, ctx) {
      const userId = challenges.consume(challengeToken);
      if (!userId) throw forbidden("انتهت صلاحية طلب الدخول — أعد المحاولة", "challenge_expired");
      const user = await resolveUserAuth(db, userId);
      if (!user) throw unauthorized();
      const okCode = await mfa.verifyChallenge(user.id, code);
      if (!okCode) throw badRequest("رمز المصادقة الثنائية غير صحيح", "mfa_invalid_code");
      const token = await issueSession(user, ctx);
      return { user, token };
    },

    async staffOtpRequest({ email }, ctx) {
      const clean = normalizeEmail(email);
      const account = await findUserByEmail(clean);
      if (!account) throw badRequest("لم يتم العثور على حساب لهذا البريد", "otp_no_account");

      const user = await resolveUserAuth(db, account.id);
      if (!user) throw badRequest("لم يتم العثور على حساب لهذا البريد", "otp_no_account");
      if (user.role === "customer") throw forbidden("هذا البريد غير مصرح له بدخول لوحة التحكم", "otp_not_staff");
      // Suspended staff can NEVER request a code.
      if (user.suspendedAt !== null) throw forbidden("حسابك موقوف مؤقتاً — تواصل مع الإدارة", "otp_suspended");

      const now = new Date();
      const expiresAt = new Date(now.getTime() + env.OTP_TTL_MINUTES * 60_000);
      const code = randomOtpCode();
      const codeHash = sha256Hex(code);

      // Replace any previous code for this email; enforce the resend
      // cooldown BEFORE replacing (so a fresh request within the cooldown is
      // rejected and the previous code stays valid).
      const existing = await db.query<Record<string, unknown>>(
        `SELECT created_at FROM otp_codes WHERE email = $1 ORDER BY created_at DESC LIMIT 1`,
        [clean],
      );
      const prev = apiRows<{ created_at: number }>(existing)[0];
      if (prev && Date.now() - prev.created_at < env.OTP_RESEND_COOLDOWN_SECONDS * 1000) {
        throw forbidden("تم إرسال رمز مؤخراً — انتظر قليلاً قبل طلب رمز جديد", "otp_cooldown");
      }
      await db.query(`DELETE FROM otp_codes WHERE email = $1`, [clean]);
      await db.query(
        `INSERT INTO otp_codes (user_id, email, code_hash, purpose, expires_at, attempts, ip, user_agent, created_at)
         VALUES ($1, $2, $3, 'staff_login', $4, 0, $5::inet, $6, $7)`,
        [user.id, clean, codeHash, expiresAt, ctx.ip, ctx.userAgent, now],
      );

      await mailer.sendOtp(clean, code);
      return { expiresAt: expiresAt.getTime(), resendAfterSeconds: env.OTP_RESEND_COOLDOWN_SECONDS };
    },

    async staffOtpVerify({ email, code }, ctx) {
      const clean = normalizeEmail(email);
      if (!/^\d{6}$/.test(code)) throw badRequest("أدخل الرمز المكوّن من 6 أرقام", "otp_invalid_format");

      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, user_id, email, code_hash, expires_at, attempts, consumed_at
         FROM otp_codes WHERE email = $1 ORDER BY created_at DESC LIMIT 1`,
        [clean],
      );
      const record = apiRows<{ id: string; user_id: string; code_hash: string; expires_at: number; attempts: number; consumed_at: number | null }>(rows)[0];
      if (!record) throw badRequest("لم يتم طلب رمز لهذا البريد — اطلب رمزاً جديداً أولاً", "otp_not_requested");
      if (record.consumed_at !== null) throw badRequest("الرمز مستخدم مسبقاً — اطلب رمزاً جديداً", "otp_used");
      if (Date.now() > record.expires_at) {
        await db.query(`DELETE FROM otp_codes WHERE id = $1`, [record.id]);
        throw badRequest("انتهت صلاحية الرمز — اطلب رمزاً جديداً", "otp_expired");
      }
      if (record.attempts >= 5) {
        await db.query(`DELETE FROM otp_codes WHERE id = $1`, [record.id]);
        throw badRequest("محاولات خاطئة كثيرة — اطلب رمزاً جديداً", "otp_too_many_attempts");
      }
      if (!timingSafeEqualHex(record.code_hash, sha256Hex(code))) {
        await db.query(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1`, [record.id]);
        throw badRequest("الرمز غير صحيح — تحقق منه وحاول مرة أخرى", "otp_wrong_code");
      }

      // Re-check staff role + suspension at redemption time (defense in
      // depth): a suspended or downgraded account can never redeem a code.
      const user = await resolveUserAuth(db, record.user_id);
      if (!user || user.role === "customer") {
        await db.query(`DELETE FROM otp_codes WHERE id = $1`, [record.id]);
        throw forbidden("هذا البريد غير مصرح له بدخول لوحة التحكم", "otp_not_staff");
      }
      if (user.suspendedAt !== null) {
        await db.query(`DELETE FROM otp_codes WHERE id = $1`, [record.id]);
        throw forbidden("حسابك موقوف مؤقتاً — تواصل مع الإدارة", "otp_suspended");
      }

      // Single-use: consume the code, then issue the session.
      await db.query(`UPDATE otp_codes SET consumed_at = now() WHERE id = $1`, [record.id]);
      const token = await issueSession(user, ctx);
      return { user, token };
    },

    async logout(token) {
      if (token) await sessions.revoke(token);
    },

    async changePassword(userId, { currentPassword, newPassword }, token) {
      if (newPassword.length < 8) throw badRequest("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل", "weak_password");
      if (newPassword === currentPassword) throw badRequest("كلمة المرور الجديدة مطابقة للحالية", "same_password");

      const rows = await db.query<{ password_hash: string | null }>(`SELECT password_hash FROM users WHERE id = $1`, [userId]);
      const account = rows[0];
      if (!account?.password_hash) throw badRequest("لا يمكن تغيير كلمة المرور لهذا الحساب", "no_password_credential");

      const ok = await passwords.verify(account.password_hash, currentPassword);
      if (!ok) throw badRequest("كلمة المرور الحالية غير صحيحة", "wrong_current_password");

      const newHash = await passwords.hash(newPassword);
      await db.query(`UPDATE users SET password_hash = $2 WHERE id = $1`, [userId, newHash]);

      // Revoke every OTHER session (the current one stays).
      await sessions.revokeAllForUser(userId, token ?? undefined);
    },
  };
}

/** Kept for API compatibility (phones module already exports the same). */
export type { Role } from "../rbac/permissions.service.js";

export function isStaff(user: AuthUser | null): boolean {
  return user !== null && user.role !== "customer";
}

// referenced by tests only — no-op guard
export function normalizePhoneForAuth(raw: string): string {
  return raw.replace(/[^\d]/g, "");
}

void isValidNormalizedPhone;

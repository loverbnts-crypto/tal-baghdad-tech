/**
 * auth/mfa.service.ts — TOTP MFA for staff accounts.
 *
 * Security model:
 *  - The TOTP shared secret is generated server-side, shown ONCE to the user
 *    (via the otpauth URI / recovery codes), and stored AEAD-encrypted
 *    (AES-256-GCM, APP_ENC_KEY) in mfa_totp.secret_encrypted — never in
 *    plaintext and never on the client.
 *  - Recovery codes are stored as SHA-256 hashes (jsonb array), displayed
 *    once at enrollment.
 *  - `enabled` only after the user proves possession with a valid TOTP code
 *    (verified_at + enabled_at set on first successful challenge).
 *  - Verification tolerates ±1 time step for clock drift.
 */
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import { badRequest, forbidden, internal } from "../common/errors.js";
import { aead } from "../security/aead.js";
import { sha256Hex, timingSafeEqualHex } from "../security/hash.js";
import { generateTotpCode, generateTotpSecret, otpauthUri, verifyTotpCode } from "../security/totp.js";
import { randomHex } from "../security/random.js";

export interface MfaRow {
  id: string;
  user_id: string;
  secret_encrypted: Buffer;
  secret_iv: Buffer;
  secret_salt: Buffer;
  verified_at: number | null;
  enabled_at: number | null;
  revoked_at: number | null;
  recovery_codes_hash: string[];
}

export interface MfaService {
  /** Create a pending enrollment (not yet enabled). Returns the secret once. */
  enroll(userId: string, email: string, issuer: string): Promise<{ secretBase32: string; otpauthUri: string; recoveryCodes: string[] }>;
  /** Activate enrollment after the user proves possession. */
  confirm(userId: string, code: string): Promise<void>;
  isEnabled(userId: string): Promise<boolean>;
  /** Used at login after password success. */
  verifyChallenge(userId: string, code: string): Promise<boolean>;
  disable(userId: string, codeOrRecovery: string): Promise<void>;
}

export function createMfaService(db: Db, encKey: string): MfaService {
  const loadRow = async (userId: string): Promise<MfaRow | null> => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT id, user_id, secret_encrypted, secret_iv, secret_salt, verified_at, enabled_at, revoked_at, recovery_codes_hash
       FROM mfa_totp WHERE user_id = $1`,
      [userId],
    );
    return apiRows<MfaRow>(rows)[0] ?? null;
  };

  return {
    async enroll(userId, email, issuer) {
      const existing = await loadRow(userId);
      if (existing && existing.enabled_at !== null && existing.revoked_at === null) {
        throw badRequest("مصادقة ثنائية مفعّلة مسبقاً", "mfa_already_enabled");
      }
      const secretBase32 = generateTotpSecret();
      const { ciphertext, iv, salt } = aead.encrypt(secretBase32, encKey);

      const recoveryCodes = Array.from({ length: 10 }, () => randomHex(8).toUpperCase());
      const recoveryHashes = recoveryCodes.map((c) => sha256Hex(c));

      if (existing) {
        await db.query(
          `UPDATE mfa_totp
           SET secret_encrypted = $2, secret_iv = $3, secret_salt = $4, verified_at = NULL,
               enabled_at = NULL, revoked_at = NULL, recovery_codes_hash = $5::jsonb
           WHERE user_id = $1`,
          [userId, ciphertext, iv, salt, JSON.stringify(recoveryHashes)],
        );
      } else {
        await db.query(
          `INSERT INTO mfa_totp (user_id, secret_encrypted, secret_iv, secret_salt, recovery_codes_hash)
           VALUES ($1, $2, $3, $4, $5::jsonb)`,
          [userId, ciphertext, iv, salt, JSON.stringify(recoveryHashes)],
        );
      }
      return { secretBase32, otpauthUri: otpauthUri(secretBase32, email, issuer), recoveryCodes };
    },

    async confirm(userId, code) {
      const row = await loadRow(userId);
      if (!row) throw badRequest("لم يتم تفعيل المصادقة الثنائية بعد", "mfa_not_enrolled");
      const secret = aead.decrypt(row.secret_encrypted, row.secret_iv, row.secret_salt, encKey);
      if (!verifyTotpCode(secret, code, Math.floor(Date.now() / 1000))) {
        throw badRequest("الرمز غير صحيح", "mfa_invalid_code");
      }
      await db.query(
        `UPDATE mfa_totp SET verified_at = now(), enabled_at = now(), revoked_at = NULL WHERE user_id = $1`,
        [userId],
      );
    },

    async isEnabled(userId) {
      const row = await loadRow(userId);
      return !!row && row.enabled_at !== null && row.revoked_at === null;
    },

    async verifyChallenge(userId, code) {
      const row = await loadRow(userId);
      if (!row || row.enabled_at === null || row.revoked_at !== null) return false;
      let secret: string;
      try {
        secret = aead.decrypt(row.secret_encrypted, row.secret_iv, row.secret_salt, encKey);
      } catch {
        return false;
      }
      const ok = verifyTotpCode(secret, code, Math.floor(Date.now() / 1000));
      if (ok) {
        await db.query(`UPDATE mfa_totp SET last_used_at = now() WHERE user_id = $1`, [userId]);
      }
      return ok;
    },

    async disable(userId, codeOrRecovery) {
      const row = await loadRow(userId);
      if (!row || row.revoked_at !== null) throw badRequest("المصادقة الثنائية غير مفعلة", "mfa_not_enabled");

      let secret: string | null = null;
      try {
        secret = aead.decrypt(row.secret_encrypted, row.secret_iv, row.secret_salt, encKey);
      } catch (err) {
        throw internal(`cannot decrypt MFA secret: ${(err as Error).message}`);
      }

      const codeValid = verifyTotpCode(secret, codeOrRecovery, Math.floor(Date.now() / 1000));
      const recoveryHashes = Array.isArray(row.recovery_codes_hash) ? row.recovery_codes_hash : [];
      const recoveryValid = recoveryHashes.some((h) => timingSafeEqualHex(h, sha256Hex(codeOrRecovery.trim().toUpperCase())));

      if (!codeValid && !recoveryValid) {
        throw forbidden("رمز غير صحيح — يجب تقديم رمز TOTP أو رمز استرداد صحيح", "mfa_invalid_code");
      }

      await db.query(
        `UPDATE mfa_totp SET revoked_at = now(), enabled_at = NULL WHERE user_id = $1`,
        [userId],
      );
    },
  };
}

/** Convenience for building the login challenge: derive the current TOTP code for a user (used in tests + dev only). */
export function devTotpCodeForSecret(secretBase32: string, atSeconds: number): string {
  return generateTotpCode(secretBase32, atSeconds);
}

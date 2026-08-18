/**
 * security/hash.ts — SHA-256 (for session tokens, OTP codes, recovery codes,
 * upload tickets — all high-entropy secrets) and timing-safe comparison.
 * Low-entropy values like passwords must use Argon2id (security/passwords.ts),
 * never SHA-256.
 */
import { createHash, timingSafeEqual } from "node:crypto";

/** SHA-256 hex digest of a UTF-8 string. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Constant-time string comparison (lengths must match). */
export function timingSafeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

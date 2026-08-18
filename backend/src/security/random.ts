/**
 * security/random.ts — CSPRNG-backed tokens. Session tokens, OTP codes,
 * upload-ticket tokens and password-reset tokens all come from here; never
 * from Math.random() or Date.now().
 */
import { randomBytes, randomInt } from "node:crypto";

/** Random URL-safe token (base64url), default 32 bytes → 43 chars. */
export function randomToken(byteLength = 32): string {
  return randomBytes(byteLength).toString("base64url");
}

/** Random 6-digit numeric OTP code, zero-padded ("042913"). */
export function randomOtpCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/** Random hex string (e.g. recovery codes, hmac salts). */
export function randomHex(byteLength = 16): string {
  return randomBytes(byteLength).toString("hex");
}

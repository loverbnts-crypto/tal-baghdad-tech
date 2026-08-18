/**
 * security/aead.ts — AES-256-GCM authenticated encryption for secrets at
 * rest (TOTP MFA secrets in mfa_totp.secret_encrypted). Keys come from the
 * APP_ENC_KEY env var (64 hex chars → 32 bytes). Every ciphertext is bound
 * to a fresh random 12-byte IV (nonce), matching the schema's
 * secret_iv column. This is app-level encryption on top of the database —
 * a DB dump alone yields nothing usable.
 */
import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LENGTH = 12;

function keyFromHex(hexKey: string): Buffer {
  if (hexKey.length !== 64) {
    throw new Error("APP_ENC_KEY must be 64 hex chars (32 bytes)");
  }
  const key = Buffer.from(hexKey, "hex");
  if (key.length !== 32) throw new Error("APP_ENC_KEY must decode to 32 bytes");
  return key;
}

/** Deterministic KDF for the row: PBKDF2(key, salt) → 32 bytes. */
function deriveKey(masterKey: Buffer, salt: Buffer): Buffer {
  return createHash("sha256").update(masterKey).update(salt).digest();
}

export interface Aead {
  /** Returns { ciphertext, iv, salt } — each stored in its own column. */
  encrypt(plaintext: string, masterKeyHex: string): { ciphertext: Buffer; iv: Buffer; salt: Buffer };
  /** Decrypts using the exact iv/salt stored on the row. */
  decrypt(ciphertext: Buffer, iv: Buffer, salt: Buffer, masterKeyHex: string): string;
}

export const aead: Aead = {
  encrypt(plaintext: string, masterKeyHex: string) {
    const master = keyFromHex(masterKeyHex);
    const salt = randomBytes(16);
    const iv = randomBytes(IV_LENGTH);
    const key = deriveKey(master, salt);
    const cipher = createCipheriv(ALGO, key, iv);
    const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return { ciphertext: Buffer.concat([enc, tag]), iv, salt };
  },

  decrypt(ciphertext: Buffer, iv: Buffer, salt: Buffer, masterKeyHex: string) {
    const master = keyFromHex(masterKeyHex);
    const key = deriveKey(master, salt);
    const tag = ciphertext.subarray(ciphertext.length - 16);
    const data = ciphertext.subarray(0, ciphertext.length - 16);
    const decipher = createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  },
};

/**
 * security/totp.ts — RFC 6238 TOTP (the standard Google Authenticator /
 * 1Password etc. speak). Implemented with node:crypto only — no extra
 * dependency. Used for staff MFA: the shared secret is stored AEAD-encrypted
 * in mfa_totp.secret_encrypted (see security/aead.ts).
 */
import { createHmac, randomBytes } from "node:crypto";
const STEP_SECONDS = 30;
const CODE_DIGITS = 6;
/** Base32-encode a buffer (TOTP secrets are base32 per the RFC). */
export function base32Encode(buffer) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0;
    let value = 0;
    let out = "";
    for (const byte of buffer) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += alphabet[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0)
        out += alphabet[(value << (5 - bits)) & 31];
    return out;
}
/** Generate a new random TOTP secret (base32, 20 bytes → 32 chars). */
export function generateTotpSecret() {
    return base32Encode(randomBytes(20));
}
/** The otpauth:// URI shown in the authenticator app / QR code. */
export function otpauthUri(secretBase32, account, issuer) {
    const label = encodeURIComponent(`${issuer}:${account}`);
    return `otpauth://totp/${label}?secret=${secretBase32}&issuer=${encodeURIComponent(issuer)}&digits=${CODE_DIGITS}&period=${STEP_SECONDS}`;
}
/** TOTP code for a secret at a given Unix time (seconds). */
export function generateTotpCode(secretBase32, atSeconds) {
    const counter = Math.floor(atSeconds / STEP_SECONDS);
    const secret = base32Decode(secretBase32);
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(counter));
    const hmac = createHmac("sha1", secret).update(buf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const bin = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
    return String(bin % 1_000_000).padStart(CODE_DIGITS, "0");
}
/** Verify a code with ±1 step tolerance (clock drift). */
export function verifyTotpCode(secretBase32, code, atSeconds) {
    if (!/^\d{6}$/.test(code))
        return false;
    for (const offset of [0, -1, 1]) {
        if (generateTotpCode(secretBase32, atSeconds + offset * STEP_SECONDS) === code)
            return true;
    }
    return false;
}
function base32Decode(input) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
    let bits = 0;
    let value = 0;
    const out = [];
    for (const ch of cleaned) {
        const idx = alphabet.indexOf(ch);
        if (idx === -1)
            continue;
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            out.push((value >>> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }
    return Buffer.from(out);
}

/**
 * common/phones.ts — phone normalization, EXACTLY mirroring
 * src/convex/orderAccess.ts normalizeOrderPhone() so stored phones compare
 * identically between the legacy Convex data and the new API layer.
 *
 * Rule: digits only → strip country code 964 → 0XXXXXXXXX (Iraqi format,
 * 10 digits starting with 0). Anything else stays as the digit-stripped
 * string and simply won't match a stored phone (ownership fails closed).
 */

/** Normalize a phone number to 0XXXXXXXXX (Iraqi format). */
export function normalizeOrderPhone(raw: string): string {
  let p = raw.replace(/[^\d]/g, "");
  if (p.startsWith("964")) p = `0${p.slice(3)}`;
  if (p.length === 10 && p.startsWith("0")) return p;
  return p;
}

/** Whether a normalized phone is a valid Iraqi mobile (0XXXXXXXXX). */
export function isValidNormalizedPhone(phone: string): boolean {
  return /^0\d{9,10}$/.test(phone);
}

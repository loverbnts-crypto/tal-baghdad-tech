/**
 * Ownership rule for the public order-by-number lookup (orders.getOrderByNumber).
 *
 * This module is intentionally free of any Convex imports so the EXACT same
 * function the query handler calls can also be unit-tested outside the
 * backend (src/scripts/verify-order-access.ts).
 *
 * The rule (enforced server-side by the handler):
 *  - orderNumber ALONE is NEVER enough to reveal an order. The caller must
 *    prove ownership with the phone used at checkout.
 *  - orderNumber + the exact phone used at checkout (normalized) → allowed.
 *  - Everything else (no phone, blank phone, wrong phone) → denied. The phone
 *    proof applies to signed-in customers too — a session alone is never
 *    enough to read an order by its (sequential, guessable) number.
 */

/** Normalize a phone number to 0XXXXXXXXX (Iraqi format) — mirrors
 *  customers.normalizePhone so stored order phones compare exactly. */
export function normalizeOrderPhone(raw: string): string {
  let p = raw.replace(/[^\d]/g, "");
  if (p.startsWith("964")) p = `0${p.slice(3)}`;
  if (p.length === 10 && p.startsWith("0")) return p;
  return p;
}

/** Decide whether a caller may view an order.
 *  @param order  the order document (only the stored customer phone is read)
 *  @param phone  the phone supplied by the caller — required, normalized here
 */
export function canViewOrder(
  order: { customer: { phone: string } },
  phone: string,
): boolean {
  const normalized = normalizeOrderPhone(phone);
  return normalized.length > 0 && order.customer.phone === normalized;
}

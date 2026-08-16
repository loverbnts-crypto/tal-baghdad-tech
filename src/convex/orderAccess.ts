/**
 * Ownership rule for the public order-by-number lookup (orders.getOrderByNumber).
 *
 * This module is intentionally free of any Convex imports so the EXACT same
 * function the query handler calls can also be unit-tested outside the
 * backend (src/scripts/verify-order-access.ts).
 *
 * The rule (enforced server-side by the handler):
 *  - Signed-in customer → only their OWN order (customerId match).
 *  - Guest → orderNumber + the exact phone used at checkout (normalized),
 *    the same proof pattern as repairs.track.
 *  - Everything else → denied. A sequential order number alone is never
 *    enough to read another customer's order.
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
 *  @param order   the order document (only ownership fields are read)
 *  @param userId  the authenticated user id, or null when signed out
 *  @param phone   the raw phone supplied by a guest (optional)
 */
export function canViewOrder(
  order: { customerId?: string | null; customer: { phone: string } },
  userId: string | null,
  phone: string | undefined,
): boolean {
  // Signed-in owner: the order must belong to this exact account.
  if (userId !== null && order.customerId === userId) return true;

  // Guests must prove ownership with the phone used at checkout.
  const normalized = phone ? normalizeOrderPhone(phone) : "";
  return normalized.length > 0 && order.customer.phone === normalized;
}

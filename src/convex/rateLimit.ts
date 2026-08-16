/**
 * Storefront rate-limiting policy (pure — no Convex imports) shared by the
 * `orders.createOrder`, `inquiries.create`, `repairs.submit` and
 * `installments.submit` mutations and their security tests
 * (src/scripts/verify-rate-limit.ts, src/scripts/verify-submit-rate-limit.ts).
 *
 * Model: sliding-window counting over ALREADY-PERSISTED rows. Every
 * successful order / inquiry / repair request / installment request for a
 * caller's key is a row in its table, so the limit is enforced by counting
 * rows created inside the window using the EXISTING indexes — no new table,
 * index or schema change is needed.
 *
 * Key: the signed-in user id when available (stable per account, cannot be
 * rotated by editing the form), otherwise the normalized phone — the business
 * identity the whole store already uses (customers dedupe, coupon per-phone
 * limits, order access). For repair/installment requests the phone is always
 * the key: those tables carry no userId column, so the normalized phone (the
 * validated identity stored on every request, indexed by by_phone) is used,
 * exactly like inquiries.create. Convex does not expose client IPs, so these
 * are the only practical server-side identities.
 *
 * Why rows instead of a separate counter table:
 *   - Zero extra writes and zero schema change.
 *   - Failed validation attempts never consume quota — a customer who fixes a
 *     typo and resubmits is not penalized.
 *   - The decision depends ONLY on server-derived state (row timestamps read
 *     from the database); there is no client-controllable input in the
 *     decision, so the limit cannot be bypassed by editing frontend values.
 *
 * Limits: generous enough that normal multi-order checkout, a follow-up
 * inquiry and a repair/installment submission are never blocked, while
 * scripted flooding (hundreds of rows in minutes, stock draining via fake
 * orders) is stopped per identity.
 */

/** Sliding window for order creation (10 minutes). */
export const ORDER_RATE_WINDOW_MS = 10 * 60 * 1000;
/** Max orders allowed per key inside the window. */
export const ORDER_RATE_MAX_PER_WINDOW = 5;

/** Sliding window for contact inquiries (10 minutes). */
export const INQUIRY_RATE_WINDOW_MS = 10 * 60 * 1000;
/** Max inquiries allowed per key inside the window. */
export const INQUIRY_RATE_MAX_PER_WINDOW = 3;

/** Sliding window for repair/installment request submission (10 minutes). */
export const SUBMIT_RATE_WINDOW_MS = 10 * 60 * 1000;
/** Max submissions allowed per key (normalized phone) inside the window. */
export const SUBMIT_RATE_MAX_PER_WINDOW = 3;

export type RateLimitKind =
  | "order"
  | "inquiry"
  | "repair"
  | "installment";

/** The Arabic error surfaced to the customer when the limit is exceeded. */
export function buildRateLimitError(kind: RateLimitKind): string {
  if (kind === "inquiry") {
    return "لقد تجاوزت الحد المسموح لإرسال الرسائل — يرجى الانتظار قليلاً ثم إعادة المحاولة";
  }
  if (kind === "repair") {
    return "لقد تجاوزت الحد المسموح لتقديم طلبات الصيانة — يرجى الانتظار قليلاً ثم إعادة المحاولة";
  }
  if (kind === "installment") {
    return "لقد تجاوزت الحد المسموح لتقديم طلبات التقسيط — يرجى الانتظار قليلاً ثم إعادة المحاولة";
  }
  return "لقد تجاوزت الحد المسموح لإنشاء الطلبات — يرجى الانتظار قليلاً ثم إعادة المحاولة";
}

/**
 * How many of the given creation timestamps fall inside the sliding window
 * ending at `now` (inclusive of the exact cutoff).
 */
export function countWithinWindow(
  timestamps: readonly number[],
  now: number,
  windowMs: number,
): number {
  const cutoff = now - windowMs;
  let count = 0;
  for (const t of timestamps) {
    if (t >= cutoff) count += 1;
  }
  return count;
}

/**
 * Whether the caller is rate-limited. `countInWindow` is the number of
 * already-persisted rows for the caller's key inside the window (computed
 * server-side); `maxPerWindow` is the configured ceiling. Reaching the
 * ceiling exactly counts as limited (>=).
 */
export function isRateLimited(
  countInWindow: number,
  maxPerWindow: number,
): boolean {
  return countInWindow >= maxPerWindow;
}

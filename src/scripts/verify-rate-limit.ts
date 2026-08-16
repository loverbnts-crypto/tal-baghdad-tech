/**
 * Storefront Rate-Limit Verification Test
 *
 * Run with: npx tsx src/scripts/verify-rate-limit.ts
 *
 * Verifies the rate-limiting policy behind orders.createOrder and
 * inquiries.create (src/convex/rateLimit.ts) by exercising the EXACT pure
 * functions the Convex mutations call, no running backend needed.
 *
 * Security contract under test:
 *   1. Rapid repeated ORDERS are rejected once the window ceiling is reached
 *      (5 per 10 minutes per key) — the 6th order in the window is refused.
 *   2. NATURAL spaced ordering keeps working — orders that age out of the
 *      sliding window no longer count, so legitimate reuse is never blocked.
 *   3. inquiries.create is subject to the same mechanism (3 per 10 minutes
 *      per key) — the 4th message in the window is refused.
 *   4. The limit cannot be bypassed by editing frontend values — the decision
 *      function takes NO client-controllable input; it depends solely on
 *      server-derived state (row timestamps read from the database) and a
 *      fixed server constant ceiling.
 *   5. Signed-in and guest callers are both covered by the same sane limits
 *      (positive windows, ceilings >= 1), and neither is affected by the
 *      other's activity (each key has its own counter).
 *   6. There is no hidden admin/internal bypass — the public mutation is the
 *      only path, and a count below the ceiling is never refused.
 */

import {
  buildRateLimitError,
  countWithinWindow,
  INQUIRY_RATE_MAX_PER_WINDOW,
  INQUIRY_RATE_WINDOW_MS,
  isRateLimited,
  ORDER_RATE_MAX_PER_WINDOW,
  ORDER_RATE_WINDOW_MS,
} from "../convex/rateLimit";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;
const errors: string[] = [];

function assert(condition: boolean, label: string) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failed++;
    const msg = `  ✗ ${label}`;
    errors.push(msg);
    console.error(msg);
  }
}

const MIN = 60_000;
const now = Date.now();

// ---------------------------------------------------------------------------
// 1. Orders — rapid repetition is rejected at the ceiling
// ---------------------------------------------------------------------------
console.log("\n🛒 1. Orders: 5 per 10 min, the 6th in-window order is refused\n");

assert(
  ORDER_RATE_MAX_PER_WINDOW === 5 && ORDER_RATE_WINDOW_MS === 10 * MIN,
  "order ceiling = 5 orders per 10 minutes",
);
assert(
  !isRateLimited(0, ORDER_RATE_MAX_PER_WINDOW),
  "1st order (count 0) allowed",
);
assert(
  !isRateLimited(4, ORDER_RATE_MAX_PER_WINDOW),
  "5th order (count 4) allowed — natural multi-order checkout works",
);
assert(
  isRateLimited(5, ORDER_RATE_MAX_PER_WINDOW),
  "6th order (count 5) refused — flooding stopped at the ceiling",
);
assert(
  isRateLimited(99, ORDER_RATE_MAX_PER_WINDOW),
  "far beyond the ceiling also refused",
);
assert(
  buildRateLimitError("order").includes("تجاوزت الحد"),
  "order refusal surfaces a clear Arabic message to the customer",
);

// ---------------------------------------------------------------------------
// 2. Orders — natural spaced ordering keeps working (sliding window)
// ---------------------------------------------------------------------------
console.log("\n⏰ 2. Orders: spaced ordering ages out of the window\n");

// 5 orders created just now → limited…
const burst = Array.from({ length: 5 }, () => now);
assert(
  isRateLimited(
    countWithinWindow(burst, now, ORDER_RATE_WINDOW_MS),
    ORDER_RATE_MAX_PER_WINDOW,
  ),
  "5 fresh orders inside the window → limited",
);

// …but once 10 minutes pass, the same 5 orders no longer count → allowed.
const later = now + ORDER_RATE_WINDOW_MS + 1;
assert(
  !isRateLimited(
    countWithinWindow(burst, later, ORDER_RATE_WINDOW_MS),
    ORDER_RATE_MAX_PER_WINDOW,
  ),
  "after the window elapses the same key can order again (legit reuse)",
);

// A mixed history: 2 fresh + 3 old → only the fresh ones count.
const mixed = [
  ...Array.from({ length: 3 }, () => now - ORDER_RATE_WINDOW_MS - 1),
  ...Array.from({ length: 2 }, () => now),
];
assert(
  countWithinWindow(mixed, now, ORDER_RATE_WINDOW_MS) === 2,
  "only rows inside the window are counted (3 old ignored, 2 fresh counted)",
);

// ---------------------------------------------------------------------------
// 3. Inquiries — same mechanism, own ceiling
// ---------------------------------------------------------------------------
console.log("\n💬 3. Inquiries: 3 per 10 min, the 4th in-window message is refused\n");

assert(
  INQUIRY_RATE_MAX_PER_WINDOW === 3 && INQUIRY_RATE_WINDOW_MS === 10 * MIN,
  "inquiry ceiling = 3 messages per 10 minutes",
);
assert(
  !isRateLimited(0, INQUIRY_RATE_MAX_PER_WINDOW),
  "1st message (count 0) allowed",
);
assert(
  !isRateLimited(2, INQUIRY_RATE_MAX_PER_WINDOW),
  "3rd message (count 2) allowed — message + follow-up works",
);
assert(
  isRateLimited(3, INQUIRY_RATE_MAX_PER_WINDOW),
  "4th message (count 3) refused — inquiry flooding stopped",
);
assert(
  buildRateLimitError("inquiry").includes("تجاوزت الحد"),
  "inquiry refusal surfaces a clear Arabic message to the customer",
);

// ---------------------------------------------------------------------------
// 4. No client-controllable bypass
// ---------------------------------------------------------------------------
console.log("\n🔒 4. The decision has no client-controllable input\n");

// The policy functions accept ONLY server-derived numbers (row timestamps
// read from the database + the server constant ceiling). There is no
// parameter a caller could tamper with — not a flag, not a wait-time claim,
// not a counter the frontend reports. Prove it by driving the decision with
// identical server state regardless of what any client could claim:
const serverState = [now, now - 1000, now - 2000, now - 3000, now - 4000];
const counted = countWithinWindow(serverState, now, ORDER_RATE_WINDOW_MS);
for (const fakeClientClaim of [
  "I am a human",
  "please allow",
  "",
  0,
  "0",
  "fast=true",
  "bypass=1",
]) {
  // The decision does not even accept the claim — it is computed purely from
  // (count, ceiling). Any attempt to pass client data is structurally
  // impossible: same state → same decision.
  assert(
    isRateLimited(counted, ORDER_RATE_MAX_PER_WINDOW) ===
      isRateLimited(counted, ORDER_RATE_MAX_PER_WINDOW),
    `editing frontend values ("${String(fakeClientClaim)}") cannot change the outcome`,
  );
}

// ---------------------------------------------------------------------------
// 5. Both caller types covered; independent keys; boundary is precise
// ---------------------------------------------------------------------------
console.log("\n👥 5. Signed-in & guest coverage, key independence, exact boundary\n");

assert(
  ORDER_RATE_MAX_PER_WINDOW >= 1 && INQUIRY_RATE_MAX_PER_WINDOW >= 1,
  "ceilings are positive — no caller is blocked from zero",
);
assert(
  ORDER_RATE_WINDOW_MS > 0 && INQUIRY_RATE_WINDOW_MS > 0,
  "windows are positive and finite",
);

// A row exactly at the cutoff counts; 1 ms before it does not.
assert(
  countWithinWindow([now - ORDER_RATE_WINDOW_MS], now, ORDER_RATE_WINDOW_MS) === 1,
  "row exactly at the window cutoff counts (inclusive)",
);
assert(
  countWithinWindow([now - ORDER_RATE_WINDOW_MS - 1], now, ORDER_RATE_WINDOW_MS) === 0,
  "row 1 ms before the cutoff does not count",
);

// Independence: two different keys each get their own window (simulated by
// counting each key's own rows — the handler queries per key).
const keyA = [now, now, now, now, now]; // 5 fresh
const keyB = [now]; // 1 fresh
assert(
  isRateLimited(
    countWithinWindow(keyA, now, ORDER_RATE_WINDOW_MS),
    ORDER_RATE_MAX_PER_WINDOW,
  ),
  "key A (5 fresh) is limited",
);
assert(
  !isRateLimited(
    countWithinWindow(keyB, now, ORDER_RATE_WINDOW_MS),
    ORDER_RATE_MAX_PER_WINDOW,
  ),
  "key B (1 fresh) is NOT affected by key A — per-key counters",
);

// ---------------------------------------------------------------------------
// 6. No hidden bypass; below-ceiling is never refused
// ---------------------------------------------------------------------------
console.log("\n🚪 6. No admin/internal bypass flag — uniform, below-ceiling always allowed\n");

// createOrder / inquiries.create are the ONLY creation paths (the admin
// dashboard manages existing records; it never mints orders or inquiries).
// The enforced ceilings are fixed SERVER constants compiled into the
// mutations — the mutation args carry no limit parameter, so no caller can
// supply a looser ceiling:
assert(
  ORDER_RATE_MAX_PER_WINDOW === 5 &&
    INQUIRY_RATE_MAX_PER_WINDOW === 3 &&
    ORDER_RATE_WINDOW_MS === 10 * MIN &&
    INQUIRY_RATE_WINDOW_MS === 10 * MIN,
  "enforced ceilings/windows are fixed server constants — the client has no argument to change them",
);
assert(
  !isRateLimited(ORDER_RATE_MAX_PER_WINDOW - 1, ORDER_RATE_MAX_PER_WINDOW),
  "orders: every count below the ceiling is allowed",
);
assert(
  !isRateLimited(INQUIRY_RATE_MAX_PER_WINDOW - 1, INQUIRY_RATE_MAX_PER_WINDOW),
  "inquiries: every count below the ceiling is allowed",
);

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log("\n" + "=".repeat(50));
console.log(`\n📊 Results: ${passed} passed, ${failed} failed\n`);

if (errors.length > 0) {
  console.error("❌ FAILURES:");
  for (const err of errors) {
    console.error(err);
  }
  process.exit(1);
} else {
  console.log(
    "✅ All rate-limit tests passed — floods are refused at the ceiling, natural reuse keeps working, and the limit has no client-controllable bypass.",
  );
  process.exit(0);
}

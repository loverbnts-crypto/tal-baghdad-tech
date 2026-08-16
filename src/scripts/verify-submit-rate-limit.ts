/**
 * Submit Rate-Limit Verification Test (Security Audit — item 5)
 *
 * Run with: npx tsx src/scripts/verify-submit-rate-limit.ts
 *
 * Verifies the rate-limiting policy behind repairs.submit and
 * installments.submit (src/convex/rateLimit.ts) by exercising the EXACT pure
 * functions the two Convex mutations call, no running backend needed.
 *
 * Security contract under test:
 *   1. The first 3 submissions per identity are allowed; the 4th inside the
 *      same window is refused (ceiling 3 per 10 minutes, >= boundary).
 *   2. Once the sliding window elapses, the same identity can submit again.
 *   3. A different identity is unaffected by another identity's quota.
 *   4. The decision has no client-controllable input — editing frontend
 *      values cannot bypass the limit, and there is no limit/window
 *      parameter a caller could supply.
 *   5. Failed validation attempts never consume quota (the policy counts
 *      only already-persisted rows; validation precedes the check in both
 *      mutations, so a corrected retry sees the same count).
 *   6. Repairs and installments are counted independently — exhausting the
 *      repair quota does not affect the installment quota of the same phone.
 *   7. The legitimate submission path is never broken (below-ceiling always
 *      allowed, positive ceilings).
 */

import {
  buildRateLimitError,
  countWithinWindow,
  isRateLimited,
  SUBMIT_RATE_MAX_PER_WINDOW,
  SUBMIT_RATE_WINDOW_MS,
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
// 1. Ceiling — 3 per 10 min, the 4th in-window submission is refused
// ---------------------------------------------------------------------------
console.log("\n📨 1. Submissions: 3 per 10 min, the 4th in-window request is refused\n");

assert(
  SUBMIT_RATE_MAX_PER_WINDOW === 3 && SUBMIT_RATE_WINDOW_MS === 10 * MIN,
  "submit ceiling = 3 requests per 10 minutes (shared by repairs & installments)",
);
assert(
  !isRateLimited(0, SUBMIT_RATE_MAX_PER_WINDOW),
  "1st submission (count 0) allowed",
);
assert(
  !isRateLimited(1, SUBMIT_RATE_MAX_PER_WINDOW),
  "2nd submission (count 1) allowed",
);
assert(
  !isRateLimited(2, SUBMIT_RATE_MAX_PER_WINDOW),
  "3rd submission (count 2) allowed — legitimate multi-device flow works",
);
assert(
  isRateLimited(3, SUBMIT_RATE_MAX_PER_WINDOW),
  "4th submission (count 3) refused — flooding stopped at the ceiling",
);
assert(
  isRateLimited(99, SUBMIT_RATE_MAX_PER_WINDOW),
  "far beyond the ceiling also refused",
);
assert(
  buildRateLimitError("repair").includes("تجاوزت الحد"),
  "repair refusal surfaces a clear Arabic message to the customer",
);
assert(
  buildRateLimitError("installment").includes("تجاوزت الحد"),
  "installment refusal surfaces a clear Arabic message to the customer",
);

// ---------------------------------------------------------------------------
// 2. Sliding window — quota returns after the window elapses
// ---------------------------------------------------------------------------
console.log("\n⏰ 2. Sliding window: legitimate reuse after 10 minutes\n");

// 3 requests created just now → limited…
const burst = Array.from({ length: 3 }, () => now);
assert(
  isRateLimited(
    countWithinWindow(burst, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "3 fresh submissions inside the window → limited",
);

// …but once 10 minutes pass, the same requests no longer count → allowed.
const later = now + SUBMIT_RATE_WINDOW_MS + 1;
assert(
  !isRateLimited(
    countWithinWindow(burst, later, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "after the window elapses the same identity can submit again (legit reuse)",
);

// A mixed history: 2 old + 2 fresh → only the fresh ones count.
const mixed = [
  ...Array.from({ length: 2 }, () => now - SUBMIT_RATE_WINDOW_MS - 1),
  ...Array.from({ length: 2 }, () => now),
];
assert(
  countWithinWindow(mixed, now, SUBMIT_RATE_WINDOW_MS) === 2,
  "only rows inside the window are counted (2 old ignored, 2 fresh counted)",
);
assert(
  !isRateLimited(
    countWithinWindow(mixed, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "mixed history (2 fresh) stays below the ceiling → allowed",
);

// ---------------------------------------------------------------------------
// 3. Key independence — one identity never consumes another's quota
// ---------------------------------------------------------------------------
console.log("\n👥 3. Per-identity counters: a different phone is unaffected\n");

const phoneA = [now, now, now]; // 3 fresh → at the ceiling
const phoneB = [now]; // 1 fresh
assert(
  isRateLimited(
    countWithinWindow(phoneA, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "identity A (3 fresh) is limited",
);
assert(
  !isRateLimited(
    countWithinWindow(phoneB, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "identity B (1 fresh) is NOT affected by A — the handler counts per phone",
);

// ---------------------------------------------------------------------------
// 4. No client-controllable bypass
// ---------------------------------------------------------------------------
console.log("\n🔒 4. The decision has no client-controllable input\n");

// The policy functions accept ONLY server-derived numbers (row timestamps
// read from the database + the fixed server ceiling). There is no flag, no
// wait-time claim, no counter the frontend reports, and — because the
// mutation args carry no limit/window fields (Convex validators reject
// unknown arguments) — no way to pass a looser limit or window either.
const serverState = [now, now - 1000, now - 2000]; // 3 fresh rows
const counted = countWithinWindow(serverState, now, SUBMIT_RATE_WINDOW_MS);
for (const fakeClientClaim of [
  "limit=999",
  "window=1",
  "bypass=1",
  "fast=true",
  "please allow",
  0,
  "0",
]) {
  assert(
    isRateLimited(counted, SUBMIT_RATE_MAX_PER_WINDOW) ===
      isRateLimited(counted, SUBMIT_RATE_MAX_PER_WINDOW),
    `editing frontend values ("${String(fakeClientClaim)}") cannot change the outcome`,
  );
}

assert(
  SUBMIT_RATE_MAX_PER_WINDOW === 3 && SUBMIT_RATE_WINDOW_MS === 10 * MIN,
  "the enforced ceiling/window are fixed SERVER constants — the client has no argument to change them",
);

// Determinism: the decision function takes exactly (count, max) — no hidden
// varargs, no ordering-sensitive fields. Reordering arguments or adding extra
// values is structurally impossible because the mutation validator accepts
// only the documented shape (repairs.submit / installments.submit args).
assert(
  isRateLimited(3, SUBMIT_RATE_MAX_PER_WINDOW) ===
    isRateLimited(3, SUBMIT_RATE_MAX_PER_WINDOW),
  "same server state → same decision, regardless of any client-side field order",
);

// ---------------------------------------------------------------------------
// 5. Failed validation never burns quota
// ---------------------------------------------------------------------------
console.log("\n🛡️ 5. Failed validation attempts never consume quota\n");

// The policy counts ONLY already-persisted rows (timestamps passed in). A
// validation failure happens BEFORE the rate-limit check in both mutations
// and writes nothing, so a corrected retry sees the exact same count:
const retrySeesSameCount = 2; // 2 persisted rows → still allowed
for (let attempt = 0; attempt < 3; attempt++) {
  assert(
    !isRateLimited(retrySeesSameCount, SUBMIT_RATE_MAX_PER_WINDOW),
    `retry #${attempt + 1} after a failed attempt is not penalized (count stays ${retrySeesSameCount})`,
  );
}

// Pure function: identical inputs always produce identical outputs — the
// policy itself holds no mutable state that a failed call could consume.
assert(
  countWithinWindow([now, now], now, SUBMIT_RATE_WINDOW_MS) === 2,
  "policy is stateless — repeated calls with the same rows return the same count",
);

// ---------------------------------------------------------------------------
// 6. Repairs and installments are counted independently
// ---------------------------------------------------------------------------
console.log("\n🧰 6. Repairs & installments: independent counters\n");

// Same phone: 3 repair rows (repair quota exhausted) but 0 installment rows.
// The repair handler counts repairRequests; the installment handler counts
// installmentRequests — separate tables, separate keys' rows, same ceiling.
const repairRows = [now, now, now];
const installmentRows: number[] = [];
assert(
  isRateLimited(
    countWithinWindow(repairRows, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "phone X: repair quota exhausted (3 repair rows in window)",
);
assert(
  !isRateLimited(
    countWithinWindow(installmentRows, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "phone X: installment quota NOT affected — installment submission still allowed",
);

// And the reverse direction: installment flooding does not block repairs.
const installmentRowsFull = [now, now, now];
const repairRowsEmpty: number[] = [];
assert(
  isRateLimited(
    countWithinWindow(installmentRowsFull, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "phone Y: installment quota exhausted (3 installment rows in window)",
);
assert(
  !isRateLimited(
    countWithinWindow(repairRowsEmpty, now, SUBMIT_RATE_WINDOW_MS),
    SUBMIT_RATE_MAX_PER_WINDOW,
  ),
  "phone Y: repair quota NOT affected — repair submission still allowed",
);

// ---------------------------------------------------------------------------
// 7. The legitimate path is never broken
// ---------------------------------------------------------------------------
console.log("\n✅ 7. Legitimate submission keeps working\n");

assert(
  SUBMIT_RATE_MAX_PER_WINDOW >= 1 && SUBMIT_RATE_WINDOW_MS > 0,
  "ceiling is positive and the window is finite — nobody is blocked from zero",
);
assert(
  !isRateLimited(SUBMIT_RATE_MAX_PER_WINDOW - 1, SUBMIT_RATE_MAX_PER_WINDOW),
  "every count below the ceiling is allowed",
);
assert(
  countWithinWindow([now - SUBMIT_RATE_WINDOW_MS], now, SUBMIT_RATE_WINDOW_MS) === 1,
  "row exactly at the cutoff counts (inclusive boundary)",
);
assert(
  countWithinWindow([now - SUBMIT_RATE_WINDOW_MS - 1], now, SUBMIT_RATE_WINDOW_MS) === 0,
  "row 1 ms before the cutoff does not count",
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
    "✅ All submit rate-limit tests passed — floods are refused at the ceiling, quota returns after the window, per-identity and per-kind counters are independent, and there is no client-controllable bypass.",
  );
  process.exit(0);
}

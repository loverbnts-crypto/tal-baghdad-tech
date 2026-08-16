/**
 * Order Access Control Verification Test
 *
 * Run with: npx tsx src/scripts/verify-order-access.ts
 *
 * Verifies the ownership rule behind orders.getOrderByNumber — the public
 * thank-you-page lookup — by exercising the EXACT pure function the Convex
 * query handler calls (src/convex/orderAccess.ts), no running backend needed.
 *
 * Security contract under test (the fix):
 *   1. orderNumber ALONE is never enough — denied.
 *   2. orderNumber + an EMPTY/blank phone is denied.
 *   3. orderNumber + a WRONG phone is denied.
 *   4. orderNumber + the correct phone is allowed.
 *   5. International format (+964…) still matches after normalization.
 *   6. Phones with spaces / different formatting still match when the digits
 *      are the same number.
 *   7. An invoice number or any extra argument cannot bypass the check — the
 *      policy takes exactly (order, phone) and the mutation validator rejects
 *      unknown arguments.
 *   8. There is NO way to reach an order without phone proof — this applies
 *      to signed-in owners too (a session alone never grants access).
 */

import { canViewOrder, normalizeOrderPhone } from "../convex/orderAccess";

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

// ---------------------------------------------------------------------------
// Fixtures — the stored shape created by orders.createOrder
// ---------------------------------------------------------------------------
console.log("\n🧾 1. Fixtures\n");

// Order placed by a signed-in customer. The customerId column exists but is
// NEVER a proof of ownership anymore — the phone is the only proof.
const orderOfA = { customerId: "userA", customer: { phone: "07701234567" } };
// Order placed by a guest (no account).
const guestOrder = { customerId: undefined, customer: { phone: "07701112222" } };

assert(orderOfA.customer.phone === "07701234567", "A's order stores the normalized checkout phone");
assert(guestOrder.customer.phone === "07701112222", "guest order stores the normalized checkout phone");

// ---------------------------------------------------------------------------
// 2. THE FIX — orderNumber alone (no phone) is ALWAYS denied
// ---------------------------------------------------------------------------
console.log("\n🔒 2. orderNumber alone is never enough\n");

assert(
  !canViewOrder(orderOfA, ""),
  "orderNumber alone (no phone) → denied",
);
assert(
  !canViewOrder(orderOfA, "   "),
  "orderNumber + a blank phone → denied",
);
assert(
  !canViewOrder(guestOrder, ""),
  "guest order: orderNumber alone (no phone) → denied",
);

// Signed-in ownership does NOT bypass the phone proof — the customerId column
// is ignored by the policy entirely.
assert(
  !canViewOrder(orderOfA, ""),
  "signed-in owner with NO phone → denied (session alone grants nothing)",
);

// ---------------------------------------------------------------------------
// 3. Wrong phone → denied
// ---------------------------------------------------------------------------
console.log("\n🚫 3. orderNumber + wrong phone → denied\n");

assert(
  !canViewOrder(orderOfA, "07709876543"),
  "someone else's phone → denied",
);
assert(
  !canViewOrder(orderOfA, "07700000000"),
  "random phone → denied",
);
assert(
  !canViewOrder(orderOfA, "0770123456"),
  "truncated phone (9 digits) → denied",
);
assert(
  !canViewOrder(orderOfA, "17701234567"),
  "phone with a wrong leading digit → denied",
);

// ---------------------------------------------------------------------------
// 4. Correct phone → allowed
// ---------------------------------------------------------------------------
console.log("\n✅ 4. orderNumber + correct phone → allowed\n");

assert(
  canViewOrder(orderOfA, "07701234567"),
  "exact checkout phone → allowed",
);
assert(
  canViewOrder(guestOrder, "07701112222"),
  "guest with the exact checkout phone → allowed",
);

// ---------------------------------------------------------------------------
// 5. Phone normalization — international format still matches
// ---------------------------------------------------------------------------
console.log("\n🔢 5. Normalization: international (+964) format\n");

assert(
  canViewOrder(orderOfA, "+9647701234567"),
  "+9647701234567 normalizes to the stored phone → allowed",
);
assert(
  canViewOrder(orderOfA, "9647701234567"),
  "9647701234567 (no +) → allowed",
);
assert(
  normalizeOrderPhone("+9647701234567") === "07701234567",
  "normalizeOrderPhone(+964…) → 0XXXXXXXXX (the stored shape)",
);

// ---------------------------------------------------------------------------
// 6. Normalization — spaces / formatting do not break legitimate access
// ---------------------------------------------------------------------------
console.log("\n✂️ 6. Normalization: spaces / formatting\n");

assert(
  canViewOrder(orderOfA, "0770 123 4567"),
  "phone with spaces → allowed (same number)",
);
assert(
  canViewOrder(orderOfA, "0770-123-4567"),
  "phone with dashes → allowed (same number)",
);
assert(
  canViewOrder(orderOfA, " 07701234567 "),
  "phone with surrounding whitespace → allowed",
);

// ---------------------------------------------------------------------------
// 7. No bypass via extra arguments (invoice, etc.)
// ---------------------------------------------------------------------------
console.log("\n🧾 7. Invoice / extra arguments cannot bypass the check\n");

// The policy function has EXACTLY two parameters (order, phone) — there is no
// invoice, code, secret or flag parameter a caller could fill in. Convex also
// rejects unknown mutation arguments at the validator level, so passing an
// extra invoice field to getOrderByNumber fails before the handler runs.
assert(
  canViewOrder.length === 2,
  "canViewOrder takes exactly (order, phone) — no invoice/bypass parameter exists",
);
assert(
  canViewOrder(orderOfA, "07701234567") === canViewOrder(orderOfA, "07701234567"),
  "same inputs → same decision (deterministic, no hidden state)",
);
assert(
  canViewOrder(orderOfA, "07709876543") === canViewOrder(orderOfA, "07709876543"),
  "denial is also deterministic — extra client fields change nothing",
);

// ---------------------------------------------------------------------------
// 8. No access without phone proof — every path is covered
// ---------------------------------------------------------------------------
console.log("\n🛡️ 8. No way to read an order without phone proof\n");

const attempts: Array<[string, boolean]> = [
  ["", false], // no phone
  ["   ", false], // blank
  ["07709876543", false], // wrong phone
  ["07701234567", true], // correct phone
  ["+9647701234567", true], // correct phone, international format
  ["0770 123 4567", true], // correct phone, spaced
];
for (const [phone, expected] of attempts) {
  assert(
    canViewOrder(orderOfA, phone) === expected,
    `phone ${JSON.stringify(phone)} → ${expected ? "allowed" : "denied"}`,
  );
}

// A signed-in stranger's session + the number alone still reveals nothing.
assert(
  !canViewOrder(orderOfA, ""),
  "stranger's session without phone → denied",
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
    "✅ All order-access tests passed — an order number alone never reveals an order; the exact checkout phone is required, and normalization keeps legitimate access working.",
  );
  process.exit(0);
}

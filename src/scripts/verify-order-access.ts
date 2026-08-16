/**
 * Order Access Control Verification Test
 *
 * Run with: npx tsx src/scripts/verify-order-access.ts
 *
 * Verifies the ownership rule behind orders.getOrderByNumber — the public
 * thank-you-page lookup — by exercising the EXACT pure function the Convex
 * query handler calls (src/convex/orderAccess.ts), no running backend needed.
 *
 * Security contract under test:
 *   1. A signed-in owner can read their own order.
 *   2. Customer B CANNOT read Customer A's order knowing only its
 *      (sequential, guessable) number.   ← the vulnerability being fixed
 *   3. Customer B CANNOT read A's order even when supplying B's own phone.
 *   4. A guest CAN read an order with the exact phone used at checkout.
 *   5. A guest with a wrong phone is denied.
 *   6. A guest with no phone at all is denied.
 *   7. International-format phone (964…) still matches the stored number.
 */

import { canViewOrder } from "../convex/orderAccess";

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
// Fixtures
// ---------------------------------------------------------------------------
console.log("\n🧾 1. Fixtures\n");

// Order placed by a signed-in customer (customerId = the user account).
const orderOfA = { customerId: "userA", customer: { phone: "07701234567" } };
// Order placed by a guest (no account → no customerId).
const guestOrder = { customerId: undefined, customer: { phone: "07701112222" } };

assert(orderOfA.customerId === "userA", "A's order is linked to userA");
assert(guestOrder.customerId === undefined, "guest order has no customerId");

// ---------------------------------------------------------------------------
// 2. Signed-in owner
// ---------------------------------------------------------------------------
console.log("\n👤 2. Signed-in owner\n");

assert(
  canViewOrder(orderOfA, "userA", undefined),
  "A (signed in) can read their own order",
);
assert(
  canViewOrder(orderOfA, "userA", ""),
  "A (signed in) can read their own order without a phone",
);

// ---------------------------------------------------------------------------
// 3. THE FIX — another customer must NOT read the order by number alone
// ---------------------------------------------------------------------------
console.log("\n🔒 3. Customer B cannot read Customer A's order\n");

assert(
  !canViewOrder(orderOfA, "userB", undefined),
  "B CANNOT read A's order by the number alone",
);
assert(
  !canViewOrder(orderOfA, null, undefined),
  "a signed-out caller CANNOT read A's order by the number alone",
);
assert(
  !canViewOrder(orderOfA, "userB", "07709876543"),
  "B CANNOT read A's order even with B's own phone",
);
assert(
  !canViewOrder(orderOfA, "userB", ""),
  "B CANNOT read A's order with an empty phone",
);

// ---------------------------------------------------------------------------
// 4. Guest proof of ownership (phone used at checkout)
// ---------------------------------------------------------------------------
console.log("\n📞 4. Guest proof of ownership\n");

assert(
  canViewOrder(guestOrder, null, "07701112222"),
  "guest with the exact checkout phone CAN read the order",
);
assert(
  canViewOrder(guestOrder, null, "+9647701112222"),
  "international-format phone (964…) still matches (normalized)",
);
assert(
  !canViewOrder(guestOrder, null, "07700000000"),
  "guest with a WRONG phone is denied",
);
assert(
  !canViewOrder(guestOrder, null, undefined),
  "guest with NO phone is denied",
);
assert(
  !canViewOrder(guestOrder, null, "   "),
  "guest with a blank phone is denied",
);

// ---------------------------------------------------------------------------
// 5. Guest order cannot be read by a signed-in stranger
// ---------------------------------------------------------------------------
console.log("\n🛡️ 5. Stranger vs. guest order\n");

assert(
  !canViewOrder(guestOrder, "userB", undefined),
  "signed-in B CANNOT read the guest order by number alone",
);
assert(
  !canViewOrder(guestOrder, "userB", "07709876543"),
  "signed-in B CANNOT read the guest order even with B's own phone",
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
  console.log("✅ All order-access tests passed — customer B cannot read customer A's order.");
  process.exit(0);
}

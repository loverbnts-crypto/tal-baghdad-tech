/**
 * Staff Role Sync Access Control Verification Test
 *
 * Run with: npx tsx src/scripts/verify-staff-sync.ts
 *
 * Verifies the role-elevation rule behind employees.syncStaffRole by
 * exercising the EXACT pure function the Convex mutation handler calls
 * (src/convex/staffSync.ts), no running backend needed.
 *
 * Security contract under test:
 *   1. A customer / guest session (isStaff: false) can NEVER be promoted —
 *      the outcome's role is always null and lastLogin is never refreshed.
 *   2. A staff session (isStaff: true) keeps its stored role untouched
 *      (role stays null here — the handler re-reads the stored role) and
 *      only refreshes its lastLogin timestamp.
 *   3. Across every possible input, the outcome never produces a non-null
 *      role — promotion through this function is structurally impossible.
 */

import { computeStaffSyncOutcome } from "../convex/staffSync";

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
// 1. Customer can never self-promote (isStaff: false)
// ---------------------------------------------------------------------------
console.log("\n🔒 1. Customer / guest session — never promoted\n");

const customer = computeStaffSyncOutcome({ isStaff: false });

assert(customer.matched === false, "customer → matched=false (no staff match)");
assert(customer.role === null, "customer → role=null (no role applied)");
assert(customer.lastLogin === false, "customer → lastLogin=false (no staff touch)");

// The old exploitable path: a customer whose email matched a pre-created
// employee record used to get elevated. Today the promotion branch does not
// exist — the customer outcome is identical regardless of any stored record.
const customerAgain = computeStaffSyncOutcome({ isStaff: false });
assert(
  customerAgain.role === null && customerAgain.matched === false,
  "repeated sync calls still never promote the customer",
);

// ---------------------------------------------------------------------------
// 2. Staff session — role untouched, lastLogin refreshed
// ---------------------------------------------------------------------------
console.log("\n👤 2. Staff session — role preserved, lastLogin refreshed\n");

const staff = computeStaffSyncOutcome({ isStaff: true });

assert(staff.matched === true, "staff → matched=true (recognised as staff)");
assert(staff.role === null, "staff → role=null (sync never rewrites roles)");
assert(staff.lastLogin === true, "staff → lastLogin=true (only staff get refreshed)");

// ---------------------------------------------------------------------------
// 3. Structural guarantee — role is always null for every input
// ---------------------------------------------------------------------------
console.log("\n🧱 3. Structural guarantee — role can never be non-null\n");

const outcomes = [
  computeStaffSyncOutcome({ isStaff: false }),
  computeStaffSyncOutcome({ isStaff: true }),
];

let anyRole = false;
for (const o of outcomes) {
  if (o.role !== null) anyRole = true;
}
assert(!anyRole, "no input produces a non-null role → self-promotion impossible");
assert(
  outcomes.some((o) => o.matched === false) &&
    outcomes.some((o) => o.matched === true),
  "both the staff and non-staff branches are exercised",
);

// The handler only patches lastLogin for staff — mirror that rule here.
assert(
  outcomes.filter((o) => o.lastLogin).length === 1,
  "lastLogin is refreshed exactly once (staff branch only)",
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
    "✅ All staff-sync tests passed — a customer can never self-promote through employees.syncStaffRole.",
  );
  process.exit(0);
}

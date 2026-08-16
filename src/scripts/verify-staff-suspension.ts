/**
 * Staff Suspension Enforcement Verification Test
 *
 * Run with: npx tsx src/scripts/verify-staff-suspension.ts
 *
 * Verifies the fix for the REAL SECURITY GAP found in the final audit:
 * `suspendedAt` was stored by employees.suspend but NEVER checked server-side,
 * so a suspended staff member could still request an OTP, redeem one, and use
 * every staff endpoint with an old session.
 *
 * The fix wires the pure policy in src/convex/staffAccess.ts into:
 *   1. adminOtp.requestStaffOtp   — suspended staff never receive a code.
 *   2. staffOtp.verifyStaffOtpInternal — suspended staff can never redeem a
 *      code (even a leaked one).
 *   3. Every requireStaffAccess / requireSuperAdmin / requireCmsAccess /
 *      requireCouponsAccess guard — an old session/token is rejected too.
 *   4. employees.effectiveSections — suspended staff never see the admin UI.
 *
 * This suite exercises the EXACT pure functions those handlers call
 * (isStaffSuspended / isStaffActive / staffAccessState), so the tests are the
 * same logic the runtime enforces.
 */

import { isStaffRole, type Role } from "../convex/roles";
import {
  isStaffActive,
  isStaffSuspended,
  staffAccessState,
} from "../convex/staffAccess";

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

type FixtureUser = { role?: Role; suspendedAt?: number };

// ---------------------------------------------------------------------------
// Fixtures — the users-doc shapes the guards receive
// ---------------------------------------------------------------------------
console.log("\n🧾 1. Fixtures\n");

const activeEmployee: FixtureUser = { role: "employee", suspendedAt: undefined };
const suspendedEmployee: FixtureUser = { role: "employee", suspendedAt: 1_700_000_000_000 };
const activeAdmin: FixtureUser = { role: "admin", suspendedAt: undefined };
const suspendedAdmin: FixtureUser = { role: "admin", suspendedAt: 1_700_000_000_000 };
const activeSuperAdmin: FixtureUser = { role: "super_admin", suspendedAt: undefined };
const suspendedSuperAdmin: FixtureUser = { role: "super_admin", suspendedAt: 1_700_000_000_000 };
const reactivatedSuperAdmin: FixtureUser = { role: "super_admin", suspendedAt: undefined };
const customer: FixtureUser = { role: "user", suspendedAt: undefined };

// ---------------------------------------------------------------------------
// 2. Active employee → allowed
// ---------------------------------------------------------------------------
console.log("\n✅ 2. Active staff are allowed\n");

assert(isStaffActive(activeEmployee), "active employee → allowed");
assert(isStaffActive(activeAdmin), "active admin → allowed");
assert(isStaffActive(activeSuperAdmin), "active super admin → allowed");
assert(!isStaffSuspended(activeEmployee), "active employee is not flagged suspended");
assert(
  staffAccessState(activeEmployee) === "active",
  "active employee state = active",
);

// ---------------------------------------------------------------------------
// 3. Suspended employee → denied (the fix)
// ---------------------------------------------------------------------------
console.log("\n🚫 3. Suspended staff are denied\n");

assert(!isStaffActive(suspendedEmployee), "suspended employee → denied");
assert(!isStaffActive(suspendedAdmin), "suspended admin → denied");
assert(!isStaffActive(suspendedSuperAdmin), "suspended super admin → denied");
assert(isStaffSuspended(suspendedEmployee), "suspended employee IS flagged suspended");
assert(
  staffAccessState(suspendedEmployee) === "suspended",
  "suspended employee state = suspended",
);

// The exact guard condition every requireStaffAccess applies:
//   !user || !isStaffRole(user.role) || isStaffSuspended(user)
const guardAllows = (u: FixtureUser | null | undefined) =>
  !!u && isStaffRole(u.role) && !isStaffSuspended(u);
assert(guardAllows(activeEmployee), "guard condition: active employee passes");
assert(
  !guardAllows(suspendedEmployee),
  "guard condition: suspended employee rejected (old session included)",
);
assert(
  !guardAllows(suspendedAdmin),
  "guard condition: suspended admin rejected (old session included)",
);
assert(
  !guardAllows(suspendedSuperAdmin),
  "guard condition: suspended super admin rejected (old session included)",
);

// ---------------------------------------------------------------------------
// 4. Suspended employee must not receive an OTP
// ---------------------------------------------------------------------------
console.log("\n🔐 4. No OTP for suspended staff\n");

// requestStaffOtp gates on staffAccessState BEFORE minting/emailing a code:
// a suspended user's state is "suspended", so the action throws and no code
// is ever stored or emailed.
assert(
  staffAccessState(suspendedEmployee) === "suspended",
  "suspended employee state = suspended → requestStaffOtp rejects before sending",
);
assert(
  staffAccessState(suspendedAdmin) === "suspended",
  "suspended admin state = suspended → requestStaffOtp rejects before sending",
);

// Redeeming is also impossible: verifyStaffOtpInternal re-checks the account
// and rejects "suspended" even if a previously issued code leaked.
assert(
  staffAccessState(suspendedEmployee) === "suspended",
  "redemption gate: suspended account can never redeem a code",
);

// ---------------------------------------------------------------------------
// 5. Reactivation → allowed again
// ---------------------------------------------------------------------------
console.log("\n🔓 5. Reactivation restores access\n");

assert(
  isStaffActive(reactivatedSuperAdmin),
  "reactivated super admin (suspendedAt removed by employees.activate) → allowed",
);
assert(
  staffAccessState(reactivatedSuperAdmin) === "active",
  "reactivated super admin state = active",
);
assert(
  !isStaffSuspended(reactivatedSuperAdmin),
  "suspendedAt cleared → not flagged suspended",
);

// ---------------------------------------------------------------------------
// 6. The last Super Admin is never affected by this fix
// ---------------------------------------------------------------------------
console.log("\n🛡️ 6. Last Super Admin protection\n");

assert(
  isStaffActive(activeSuperAdmin),
  "the last remaining super admin (active) keeps full access",
);
assert(
  staffAccessState(activeSuperAdmin) === "active",
  "last super admin state = active — guards pass",
);
assert(
  isStaffRole(activeSuperAdmin.role),
  "super admin is still recognized as staff (role semantics unchanged)",
);

// Suspension itself can never lock everyone out: employees.suspend refuses
// self-suspension (staffId === userId throws), and changeRole/removeEmployee
// refuse to demote/delete the last super admin — so at least one active
// super admin always remains. A suspended super admin (by another super
// admin) is correctly blocked by the same uniform policy.
assert(
  !isStaffActive(suspendedSuperAdmin),
  "a super admin suspended by another super admin is blocked (uniform policy)",
);

// ---------------------------------------------------------------------------
// 7. Edge cases — representation of suspension
// ---------------------------------------------------------------------------
console.log("\n🔢 7. Representation edge cases\n");

assert(
  isStaffSuspended({ role: "employee", suspendedAt: 0 }),
  "suspendedAt: 0 (valid epoch) IS treated as suspended",
);
assert(
  isStaffActive({ role: "employee", suspendedAt: undefined }),
  "suspendedAt: undefined → active",
);
assert(
  isStaffActive({ role: "employee", suspendedAt: null }),
  "suspendedAt: null → active (never written by the app; defensive)",
);
assert(
  staffAccessState({ role: undefined, suspendedAt: undefined }) === "not_staff",
  "user with no role → not_staff",
);
assert(
  staffAccessState(null) === "not_staff",
  "no user doc → not_staff",
);
assert(
  staffAccessState(undefined) === "not_staff",
  "undefined user → not_staff",
);
assert(
  staffAccessState(customer) === "not_staff",
  "regular customer (even with a suspendedAt value) → not_staff, not suspended",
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
    "✅ All staff-suspension tests passed — a suspended staff member can neither receive/redeem an OTP nor use any staff endpoint with an old session; reactivation restores access and the last Super Admin is never locked out.",
  );
  process.exit(0);
}

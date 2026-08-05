/**
 * Permission System Verification Test
 *
 * Run with: npx tsx src/scripts/verify-permissions.ts
 *
 * This script tests the contract of the shared roles.ts module without
 * requiring a running Convex backend — it verifies the logic that both
 * the frontend and backend depend on for authorization decisions.
 *
 * Tests:
 *   1. Role definitions (ROLES, STAFF_ROLES, Role type)
 *   2. isStaffRole() for each role
 *   3. hasSectionAccess() for every role × section combination
 *   4. Super Admin has access to everything
 *   5. Admin has access to expected sections, denied from Super Admin sections
 *   6. Employee has access to limited sections, denied from admin sections
 *   7. USER (customer) has no admin access
 *   8. undefined/null roles have no access
 *   9. SECTION_PERMISSIONS completeness
 *  10. ROLE_LABELS completeness
 */

// We import from the source file — this is a plain TypeScript module
// with no Convex imports, so it works in any Node.js/tsx context.
import {
  ROLES,
  type Role,
  STAFF_ROLES,
  isStaffRole,
  hasSectionAccess,
  type AdminSection,
  SECTION_PERMISSIONS,
  ROLE_LABELS,
  ROLE_DESCRIPTIONS,
} from "../convex/roles";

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

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual === expected) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failed++;
    const msg = `  ✗ ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
    errors.push(msg);
    console.error(msg);
  }
}

// ---------------------------------------------------------------------------
// 1. Role definitions
// ---------------------------------------------------------------------------
console.log("\n🔐 1. Role definitions\n");

assertEqual(ROLES.USER, "user", "ROLES.USER === 'user'");
assertEqual(ROLES.SUPER_ADMIN, "super_admin", "ROLES.SUPER_ADMIN === 'super_admin'");
assertEqual(ROLES.ADMIN, "admin", "ROLES.ADMIN === 'admin'");
assertEqual(ROLES.EMPLOYEE, "employee", "ROLES.EMPLOYEE === 'employee'");

assert(
  STAFF_ROLES.includes(ROLES.SUPER_ADMIN),
  "STAFF_ROLES includes SUPER_ADMIN",
);
assert(
  STAFF_ROLES.includes(ROLES.ADMIN),
  "STAFF_ROLES includes ADMIN",
);
assert(
  STAFF_ROLES.includes(ROLES.EMPLOYEE),
  "STAFF_ROLES includes EMPLOYEE",
);
assert(
  !STAFF_ROLES.includes(ROLES.USER),
  "STAFF_ROLES does NOT include USER",
);

// ---------------------------------------------------------------------------
// 2. isStaffRole
// ---------------------------------------------------------------------------
console.log("\n👤 2. isStaffRole\n");

assert(isStaffRole(ROLES.SUPER_ADMIN), "isStaffRole(super_admin) === true");
assert(isStaffRole(ROLES.ADMIN), "isStaffRole(admin) === true");
assert(isStaffRole(ROLES.EMPLOYEE), "isStaffRole(employee) === true");
assert(!isStaffRole(ROLES.USER), "isStaffRole(user) === false");
assert(!isStaffRole(null), "isStaffRole(null) === false");
assert(!isStaffRole(undefined), "isStaffRole(undefined) === false");

// ---------------------------------------------------------------------------
// 3. hasSectionAccess — every role × every section
// ---------------------------------------------------------------------------
console.log("\n📋 3. hasSectionAccess — role × section matrix\n");

const ALL_SECTIONS: AdminSection[] = Object.keys(SECTION_PERMISSIONS) as AdminSection[];
const ALL_ROLES: Role[] = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE, ROLES.USER];

// Define expected access matrix
// Each section → which roles SHOULD have access
const EXPECTED_ACCESS: Record<AdminSection, Role[]> = {
  overview:     [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  products:     [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  orders:       [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  customers:    [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  coupons:      [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  inquiries:    [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  installments: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  repairs:      [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  warranties:   [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  cms:          [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  employees:    [ROLES.SUPER_ADMIN],
  settings:     [ROLES.SUPER_ADMIN],
};

for (const section of ALL_SECTIONS) {
  for (const role of ALL_ROLES) {
    const expected = EXPECTED_ACCESS[section]?.includes(role) ?? false;
    const actual = hasSectionAccess(role, section);
    assertEqual(
      actual,
      expected,
      `hasSectionAccess(${role}, ${section}) === ${expected}`,
    );
  }
}

// ---------------------------------------------------------------------------
// 4. Super Admin: full access
// ---------------------------------------------------------------------------
console.log("\n👑 4. Super Admin — full access\n");

for (const section of ALL_SECTIONS) {
  assert(
    hasSectionAccess(ROLES.SUPER_ADMIN, section),
    `Super Admin can access "${section}"`,
  );
}

// ---------------------------------------------------------------------------
// 5. Admin: product/customer/etc access, denied from settings
// ---------------------------------------------------------------------------
console.log("\n🛡️ 5. Admin — expected access, denied from Super Admin only\n");

assert(
  hasSectionAccess(ROLES.ADMIN, "products"),
  "Admin can access products",
);
assert(
  hasSectionAccess(ROLES.ADMIN, "orders"),
  "Admin can access orders",
);
assert(
  hasSectionAccess(ROLES.ADMIN, "customers"),
  "Admin can access customers",
);
assert(
  hasSectionAccess(ROLES.ADMIN, "coupons"),
  "Admin can access coupons",
);
assert(
  hasSectionAccess(ROLES.ADMIN, "cms"),
  "Admin can access cms",
);
assert(
  !hasSectionAccess(ROLES.ADMIN, "settings"),
  "Admin CANNOT access settings",
);
assert(
  !hasSectionAccess(ROLES.ADMIN, "employees"),
  "Admin CANNOT access employees",
);

// ---------------------------------------------------------------------------
// 6. Employee: orders/inquiries only, denied from products/customers/settings
// ---------------------------------------------------------------------------
console.log("\n🧑‍💼 6. Employee — limited access\n");

assert(
  hasSectionAccess(ROLES.EMPLOYEE, "orders"),
  "Employee can access orders",
);
assert(
  hasSectionAccess(ROLES.EMPLOYEE, "inquiries"),
  "Employee can access inquiries",
);
assert(
  hasSectionAccess(ROLES.EMPLOYEE, "installments"),
  "Employee can access installments",
);
assert(
  hasSectionAccess(ROLES.EMPLOYEE, "repairs"),
  "Employee can access repairs",
);
assert(
  hasSectionAccess(ROLES.EMPLOYEE, "warranties"),
  "Employee can access warranties",
);
assert(
  !hasSectionAccess(ROLES.EMPLOYEE, "products"),
  "Employee CANNOT access products",
);
assert(
  !hasSectionAccess(ROLES.EMPLOYEE, "customers"),
  "Employee CANNOT access customers",
);
assert(
  !hasSectionAccess(ROLES.EMPLOYEE, "coupons"),
  "Employee CANNOT access coupons",
);
assert(
  !hasSectionAccess(ROLES.EMPLOYEE, "cms"),
  "Employee CANNOT access cms",
);
assert(
  !hasSectionAccess(ROLES.EMPLOYEE, "settings"),
  "Employee CANNOT access settings",
);
assert(
  !hasSectionAccess(ROLES.EMPLOYEE, "employees"),
  "Employee CANNOT access employees",
);

// ---------------------------------------------------------------------------
// 7. USER: no admin access at all
// ---------------------------------------------------------------------------
console.log("\n👤 7. Customer (USER) — no admin access\n");

for (const section of ALL_SECTIONS) {
  assert(
    !hasSectionAccess(ROLES.USER, section),
    `USER cannot access "${section}"`,
  );
}

// ---------------------------------------------------------------------------
// 8. null/undefined role
// ---------------------------------------------------------------------------
console.log("\n❓ 8. null/undefined role — no access\n");

for (const section of ALL_SECTIONS) {
  assert(
    !hasSectionAccess(null, section),
    `null cannot access "${section}"`,
  );
  assert(
    !hasSectionAccess(undefined, section),
    `undefined cannot access "${section}"`,
  );
}

// ---------------------------------------------------------------------------
// 9. SECTION_PERMISSIONS completeness
// ---------------------------------------------------------------------------
console.log("\n📦 9. SECTION_PERMISSIONS completeness\n");

assert(
  ALL_SECTIONS.includes("overview"),
  "SECTION_PERMISSIONS includes overview",
);
assert(
  ALL_SECTIONS.includes("products"),
  "SECTION_PERMISSIONS includes products",
);
assert(
  ALL_SECTIONS.includes("orders"),
  "SECTION_PERMISSIONS includes orders",
);
assert(
  ALL_SECTIONS.includes("customers"),
  "SECTION_PERMISSIONS includes customers",
);
assert(
  ALL_SECTIONS.includes("coupons"),
  "SECTION_PERMISSIONS includes coupons",
);
assert(
  ALL_SECTIONS.includes("inquiries"),
  "SECTION_PERMISSIONS includes inquiries",
);
assert(
  ALL_SECTIONS.includes("installments"),
  "SECTION_PERMISSIONS includes installments",
);
assert(
  ALL_SECTIONS.includes("repairs"),
  "SECTION_PERMISSIONS includes repairs",
);
assert(
  ALL_SECTIONS.includes("warranties"),
  "SECTION_PERMISSIONS includes warranties",
);
assert(
  ALL_SECTIONS.includes("cms"),
  "SECTION_PERMISSIONS includes cms",
);
assert(
  ALL_SECTIONS.includes("employees"),
  "SECTION_PERMISSIONS includes employees",
);
assert(
  ALL_SECTIONS.includes("settings"),
  "SECTION_PERMISSIONS includes settings",
);

// ---------------------------------------------------------------------------
// 10. ROLE_LABELS completeness
// ---------------------------------------------------------------------------
console.log("\n🏷️ 10. ROLE_LABELS completeness\n");

for (const role of ALL_ROLES) {
  assert(
    ROLE_LABELS[role] !== undefined,
    `ROLE_LABELS has entry for "${role}"`,
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log("\n" + "=".repeat(50));
console.log(`\n📊 Results: ${passed} passed, ${failed} failed, ${errors.length > 0 ? errors.length : 0} errors\n`);

if (errors.length > 0) {
  console.error("❌ FAILURES:");
  for (const err of errors) {
    console.error(err);
  }
  process.exit(1);
} else {
  console.log("✅ All permission tests passed!");
  process.exit(0);
}
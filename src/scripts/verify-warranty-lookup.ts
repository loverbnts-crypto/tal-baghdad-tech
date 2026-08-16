/**
 * Warranty Lookup Access Control Verification Test
 *
 * Run with: npx tsx src/scripts/verify-warranty-lookup.ts
 *
 * Verifies the ownership rule behind warranties.lookup — the public warranty
 * search — by exercising the EXACT pure function the Convex query handler
 * calls (src/convex/warrantyAccess.ts), no running backend needed.
 *
 * Security contract under test:
 *   1. warrantyNumber alone NEVER reveals a certificate.   ← the fix
 *   2. warrantyNumber + a WRONG phone is denied.
 *   3. warrantyNumber + the correct phone is allowed.
 *   4. Phone normalization (964…, spaces, case) does not break legitimate
 *      access, and the invoice path still requires phone + invoice.
 */

import { canViewWarranty } from "../convex/warrantyAccess";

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
// Fixtures — a real certificate as stored by generateWarrantiesForOrder
// ---------------------------------------------------------------------------
console.log("\n🧾 1. Fixtures\n");

const cert = {
  warrantyNumber: "TB-WRN-1001",
  customerPhone: "07701234567",
  invoiceNumber: "TB-1001",
};

assert(cert.warrantyNumber === "TB-WRN-1001", "certificate fixture created");

// ---------------------------------------------------------------------------
// 2. THE FIX — number alone must never reveal the certificate
// ---------------------------------------------------------------------------
console.log("\n🔒 2. warrantyNumber alone is NOT enough\n");

assert(
  !canViewWarranty(cert, "TB-WRN-1001", undefined, undefined),
  "number alone (no phone) → denied",
);
assert(
  !canViewWarranty(cert, "TB-WRN-1001", "", undefined),
  "number with an empty phone → denied",
);
assert(
  !canViewWarranty(cert, "TB-WRN-1001", "   ", undefined),
  "number with a blank phone → denied",
);
assert(
  !canViewWarranty(cert, "TB-WRN-1001", undefined, "TB-1001"),
  "number + invoice but NO phone → denied",
);

// ---------------------------------------------------------------------------
// 3. Number + wrong phone → denied
// ---------------------------------------------------------------------------
console.log("\n🚫 3. warrantyNumber + wrong phone → denied\n");

assert(
  !canViewWarranty(cert, "TB-WRN-1001", "07709876543", undefined),
  "number + someone else's phone → denied",
);
assert(
  !canViewWarranty(cert, "TB-WRN-1001", "07700000000", "TB-1001"),
  "number + wrong phone (even with the right invoice) → denied",
);

// ---------------------------------------------------------------------------
// 4. Number + correct phone → allowed
// ---------------------------------------------------------------------------
console.log("\n✅ 4. warrantyNumber + correct phone → allowed\n");

assert(
  canViewWarranty(cert, "TB-WRN-1001", "07701234567", undefined),
  "number + exact phone → allowed",
);

// ---------------------------------------------------------------------------
// 5. Phone normalization does not break legitimate access
// ---------------------------------------------------------------------------
console.log("\n🔢 5. Phone normalization\n");

assert(
  canViewWarranty(cert, "tb-wrn-1001", "+9647701234567", undefined),
  "lowercase number + international (964) phone → allowed",
);
assert(
  canViewWarranty(cert, "TB-WRN-1001", "0770 123 4567", undefined),
  "phone with spaces → allowed",
);
assert(
  canViewWarranty(cert, "TB-WRN-1001", "07701234567", "whatever"),
  "extra invoice arg is ignored on the number path → allowed",
);

// ---------------------------------------------------------------------------
// 6. Invoice path — phone + invoice both required
// ---------------------------------------------------------------------------
console.log("\n🧾 6. Invoice path (phone + invoice number)\n");

assert(
  canViewWarranty(cert, undefined, "07701234567", "tb-1001"),
  "phone + invoice (lowercase invoice normalized) → allowed",
);
assert(
  !canViewWarranty(cert, undefined, "07709876543", "TB-1001"),
  "invoice with the WRONG phone → denied",
);
assert(
  !canViewWarranty(cert, undefined, undefined, "TB-1001"),
  "invoice with NO phone → denied",
);
assert(
  !canViewWarranty(cert, undefined, "07701234567", undefined),
  "phone with NO invoice → denied",
);
assert(
  !canViewWarranty(cert, undefined, undefined, undefined),
  "no fields at all → denied",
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
    "✅ All warranty-lookup tests passed — a warranty number alone never reveals the certificate.",
  );
  process.exit(0);
}

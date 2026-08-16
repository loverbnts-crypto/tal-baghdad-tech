/**
 * Upload Access Control Verification Test
 *
 * Run with: npx tsx src/scripts/verify-upload-access.ts
 *
 * Verifies the ticket gate behind the storefront uploads
 * (src/convex/uploads.ts + src/convex/uploadAccess.ts) by exercising the
 * EXACT pure policy functions the Convex mutations call, no running backend
 * needed.
 *
 * Background: installments.generateUploadUrl and repairs.generateUploadUrl
 * were public mutations that let ANY caller mint unlimited storage upload
 * URLs with a single call. They were removed; uploads now go through
 * `uploads.requestUploadTicket` (rate-capped per kind) exchanged ONCE for a
 * URL by `uploads.generateUploadUrl`.
 *
 * Security contract under test:
 *   1. Unknown / invalid ticket kinds are rejected.
 *   2. Minting is rate-capped — the 100th outstanding ticket is refused.
 *   3. A random / forged token never yields an upload URL.
 *   4. A ticket is single-use — the second exchange with the same token fails.
 *   5. An expired ticket is refused.
 *   6. The LEGITIMATE flow still works: mint → exchange → upload URL granted,
 *      for both the "installment" and "repair" kinds.
 */

import {
  canMintUploadTicket,
  isUploadTicketKind,
  isUploadTicketUsable,
  UPLOAD_TICKET_KINDS,
  UPLOAD_TICKET_MAX_ACTIVE_PER_KIND,
  UPLOAD_TICKET_TTL_MS,
} from "../convex/uploadAccess";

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
// 1. Ticket kinds are validated server-side
// ---------------------------------------------------------------------------
console.log("\n🎫 1. Ticket kind validation\n");

assert(
  UPLOAD_TICKET_KINDS.includes("installment") && UPLOAD_TICKET_KINDS.includes("repair"),
  "installment + repair kinds exist",
);
assert(isUploadTicketKind("installment"), "kind 'installment' accepted");
assert(isUploadTicketKind("repair"), "kind 'repair' accepted");
assert(!isUploadTicketKind("anything"), "unknown kind 'anything' rejected");
assert(!isUploadTicketKind(""), "empty kind rejected");

// ---------------------------------------------------------------------------
// 2. Minting is rate-capped per kind
// ---------------------------------------------------------------------------
console.log("\n🚧 2. Rate cap on outstanding tickets\n");

assert(
  canMintUploadTicket(0),
  "mint allowed when no tickets outstanding",
);
assert(
  canMintUploadTicket(UPLOAD_TICKET_MAX_ACTIVE_PER_KIND - 1),
  "mint allowed at cap-1 outstanding",
);
assert(
  !canMintUploadTicket(UPLOAD_TICKET_MAX_ACTIVE_PER_KIND),
  `mint refused at ${UPLOAD_TICKET_MAX_ACTIVE_PER_KIND} outstanding (abuse stopped)`,
);
assert(
  !canMintUploadTicket(999),
  "mint refused far beyond the cap",
);

// ---------------------------------------------------------------------------
// 3. Forged / unknown tokens never yield a URL
// ---------------------------------------------------------------------------
console.log("\n🔑 3. Forged token rejected\n");

const now = Date.now();
assert(
  !isUploadTicketUsable(
    { token: "real-ticket", expiresAt: now + UPLOAD_TICKET_TTL_MS },
    "forged-token",
    now,
  ).ok,
  "attacker's random token does not match any ticket → denied",
);

// ---------------------------------------------------------------------------
// 4. A ticket is single-use — the second exchange fails
// ---------------------------------------------------------------------------
console.log("\n♻️  4. Single-use tickets\n");

const freshTicket = {
  token: "tb-ticket-0001",
  expiresAt: now + UPLOAD_TICKET_TTL_MS,
};

const firstUse = isUploadTicketUsable(freshTicket, freshTicket.token, now);
assert(firstUse.ok === true, "first exchange of a valid ticket → allowed");

const afterUse: typeof freshTicket = { ...freshTicket, usedAt: now };
const secondUse = isUploadTicketUsable(afterUse, freshTicket.token, now);
assert(
  secondUse.ok === false && /مستخدم مسبقاً/.test(secondUse.ok ? "" : secondUse.reason),
  "second exchange with the same token → denied (single use)",
);

// ---------------------------------------------------------------------------
// 5. Expired tickets are refused
// ---------------------------------------------------------------------------
console.log("\n⏳ 5. Expiry\n");

const expiredTicket = {
  token: "tb-ticket-0002",
  expiresAt: now - 1000,
};
const expiredUse = isUploadTicketUsable(expiredTicket, expiredTicket.token, now);
assert(
  expiredUse.ok === false && /انتهت الصلاحية/.test(expiredUse.ok ? "" : expiredUse.reason),
  "expired ticket → denied",
);

// ---------------------------------------------------------------------------
// 6. THE LEGITIMATE FLOW still works (installment + repair)
// ---------------------------------------------------------------------------
console.log("\n✅ 6. Legitimate storefront upload flow\n");

for (const kind of UPLOAD_TICKET_KINDS) {
  const ticket = {
    token: `tb-legit-${kind}`,
    expiresAt: now + UPLOAD_TICKET_TTL_MS,
  };
  const usable = isUploadTicketUsable(ticket, ticket.token, now);
  assert(
    usable.ok === true,
    `[${kind}] ticket minted → exchange granted an upload URL`,
  );
  // After the exchange the handler marks usedAt — same shape as a consumed ticket.
  const consumed = { ...ticket, usedAt: now };
  assert(
    !isUploadTicketUsable(consumed, ticket.token, now).ok,
    `[${kind}] consumed ticket cannot be re-exchanged`,
  );
}

// One ticket = one URL: even a patient attacker cannot exceed the cap or
// reuse tokens, so URL minting is bounded per kind.
assert(
  isUploadTicketUsable(
    { token: "x", expiresAt: now + UPLOAD_TICKET_TTL_MS },
    "x",
    now,
  ).ok,
  "sanity: an unused, unexpired ticket with the right token IS usable",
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
    "✅ All upload-access tests passed — upload URLs are ticket-gated, single-use and rate-capped; the legit installment/repair flow still works.",
  );
  process.exit(0);
}

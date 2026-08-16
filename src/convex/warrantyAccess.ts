/**
 * Ownership rule for the public warranty lookup (warranties.lookup).
 *
 * This module is intentionally free of any Convex imports (it only uses the
 * pure normalizeOrderPhone from ./orderAccess) so the EXACT same function the
 * query handler calls can also be unit-tested outside the backend
 * (src/scripts/verify-warranty-lookup.ts).
 *
 * The rule (enforced server-side by the handler):
 *  - warrantyNumber alone is NEVER enough to reveal a certificate.
 *  - warrantyNumber + the exact phone used at purchase (normalized) → allowed.
 *  - phone + invoiceNumber (both) → allowed, phone must match.
 *  - Anything else → denied.
 */

import { normalizeOrderPhone } from "./orderAccess";

/** Decide whether a caller may view a warranty certificate.
 *  @param warranty   the warranty document (only ownership fields are read)
 *  @param rawNumber  warranty number as typed (optional)
 *  @param rawPhone   phone as typed (optional)
 *  @param rawInvoice invoice number as typed (optional)
 */
export function canViewWarranty(
  warranty: {
    warrantyNumber: string;
    customerPhone: string;
    invoiceNumber: string;
  },
  rawNumber: string | undefined,
  rawPhone: string | undefined,
  rawInvoice: string | undefined,
): boolean {
  const normalizedPhone = normalizeOrderPhone(rawPhone ?? "");

  const num = (rawNumber ?? "").trim().toUpperCase();
  if (num) {
    // Number path: the phone is the proof of ownership — required and exact.
    return (
      normalizedPhone.length > 0 &&
      num === warranty.warrantyNumber &&
      warranty.customerPhone === normalizedPhone
    );
  }

  // Invoice path: phone + invoice number both required, phone must match.
  const invoice = (rawInvoice ?? "").trim().toUpperCase();
  return (
    normalizedPhone.length > 0 &&
    invoice.length > 0 &&
    warranty.customerPhone === normalizedPhone &&
    warranty.invoiceNumber === invoice
  );
}

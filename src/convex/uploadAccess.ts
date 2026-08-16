/**
 * Upload-ticket policy (pure — no Convex imports) shared by the upload
 * mutations (src/convex/uploads.ts) and their security tests.
 *
 * Why tickets exist: the storefront lets GUESTS attach files to installment
 * requests and repair bookings BEFORE submitting the form, so the upload-URL
 * mutation cannot require a signed-in user. Instead the caller must first
 * obtain a short-lived, single-use ticket (`requestUploadTicket`), which is
 * rate-capped per kind, and then exchange it exactly ONCE for a storage
 * upload URL (`generateUploadUrl`). A caller who simply knows the endpoint
 * can no longer mint unlimited upload URLs — the server enforces the ticket,
 * its expiry, its single use, and a per-kind cap on outstanding tickets.
 */

export const UPLOAD_TICKET_TTL_MS = 15 * 60 * 1000; // 15 minutes
/** Max outstanding (unexpired) tickets per kind — shared by guests + signed-in. */
export const UPLOAD_TICKET_MAX_ACTIVE_PER_KIND = 100;

export const UPLOAD_TICKET_KINDS = ["installment", "repair"] as const;
export type UploadTicketKind = (typeof UPLOAD_TICKET_KINDS)[number];

export function isUploadTicketKind(value: string): value is UploadTicketKind {
  return (UPLOAD_TICKET_KINDS as readonly string[]).includes(value);
}

/** Whether a new ticket may be minted given how many are already active. */
export function canMintUploadTicket(
  activeCount: number,
  max = UPLOAD_TICKET_MAX_ACTIVE_PER_KIND,
): boolean {
  return activeCount < max;
}

export type TicketCheckResult =
  | { ok: true }
  | { ok: false; reason: string };

/** The exact server-side gate for exchanging a ticket for an upload URL. */
export function isUploadTicketUsable(
  ticket: {
    token: string;
    expiresAt: number;
    usedAt?: number | undefined;
  },
  suppliedToken: string,
  now: number,
): TicketCheckResult {
  if (ticket.token !== suppliedToken) {
    return { ok: false, reason: "رمز الرفع غير صالح" };
  }
  if (ticket.usedAt !== undefined) {
    return { ok: false, reason: "رمز الرفع مستخدم مسبقاً" };
  }
  if (now > ticket.expiresAt) {
    return { ok: false, reason: "انتهت صلاحية رمز الرفع — اطلب رمزاً جديداً" };
  }
  return { ok: true };
}

import type { Doc } from "@/convex/_generated/dataModel";
import type { InquiryStatus } from "@/convex/schema";
import { waCustomerLink } from "./orders-utils";

export type Inquiry = Doc<"inquiries">;

/* ------------------------------------------------------------------ */
/*  Inquiry statuses                                                   */
/* ------------------------------------------------------------------ */

export const INQUIRY_STATUSES: {
  value: InquiryStatus;
  label: string;
  badge: string;
  dot: string;
}[] = [
  {
    value: "new",
    label: "جديدة",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
  },
  {
    value: "read",
    label: "مقروءة",
    badge: "bg-gold/15 text-gold-deep ring-1 ring-gold/30",
    dot: "bg-gold",
  },
  {
    value: "archived",
    label: "مؤرشفة",
    badge: "bg-ink/8 text-ink/55 ring-1 ring-ink/15",
    dot: "bg-ink/50",
  },
];

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> =
  Object.fromEntries(
    INQUIRY_STATUSES.map((s) => [s.value, s.label]),
  ) as Record<InquiryStatus, string>;

export function inquiryStatusMeta(status: InquiryStatus) {
  return (
    INQUIRY_STATUSES.find((s) => s.value === status) ?? INQUIRY_STATUSES[0]
  );
}

/* ------------------------------------------------------------------ */
/*  Formatting                                                         */
/* ------------------------------------------------------------------ */

export function formatInquiryDateTime(ts: number): string {
  return new Date(ts).toLocaleString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** WhatsApp deep link to the inquirer (support channel). */
export function waInquiryLink(inquiry: Pick<Inquiry, "phone" | "name">): string {
  return waCustomerLink(
    inquiry.phone,
    `مرحباً ${inquiry.name} 👋، وصلنا استفسارك وسنرد عليك قريباً`,
  );
}

/** Copy a phone number to the clipboard (with Arabic toast-friendly result). */
export async function copyPhone(phone: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(phone);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = phone;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  New-inquiry alert tracking (per admin browser)                     */
/* ------------------------------------------------------------------ */

const SEEN_KEY = "telbaghdad-inquiries-seen";

export function getSeenNewInquiries(): number {
  const raw = Number(localStorage.getItem(SEEN_KEY));
  return Number.isFinite(raw) ? raw : 0;
}

export function setSeenNewInquiries(count: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(count));
  } catch {
    // ignore
  }
}

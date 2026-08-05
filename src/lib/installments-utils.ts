import type { Doc } from "@/convex/_generated/dataModel";
import type { InstallmentStatus } from "@/convex/schema";
import { formatIQD } from "./orders-utils";
import { waCustomerLink } from "./orders-utils";

// Re-export the shared IQD formatter for admin pages that import from here.
export { formatIQD };

export type InstallmentRequest = Doc<"installmentRequests">;

/* ------------------------------------------------------------------ */
/*  Statuses                                                           */
/* ------------------------------------------------------------------ */

export const INSTALLMENT_STATUSES: {
  value: InstallmentStatus;
  label: string;
  badge: string;
  dot: string;
}[] = [
  {
    value: "pending",
    label: "قيد المراجعة",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
  },
  {
    value: "approved",
    label: "موافق عليه",
    badge: "bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/25",
    dot: "bg-emerald-600",
  },
  {
    value: "rejected",
    label: "مرفوض",
    badge: "bg-ink/8 text-ink/60 ring-1 ring-ink/15",
    dot: "bg-ink/50",
  },
  {
    value: "completed",
    label: "مكتمل",
    badge: "bg-gold/15 text-gold-deep ring-1 ring-gold/30",
    dot: "bg-gold",
  },
  {
    value: "needs_docs",
    label: "مستندات ناقصة",
    badge: "bg-sky-600/10 text-sky-700 ring-1 ring-sky-600/25",
    dot: "bg-sky-600",
  },
];

export const INSTALLMENT_STATUS_LABELS: Record<InstallmentStatus, string> =
  Object.fromEntries(
    INSTALLMENT_STATUSES.map((s) => [s.value, s.label]),
  ) as Record<InstallmentStatus, string>;

export function installmentStatusMeta(status: InstallmentStatus) {
  return (
    INSTALLMENT_STATUSES.find((s) => s.value === status) ??
    INSTALLMENT_STATUSES[0]
  );
}

/* ------------------------------------------------------------------ */
/*  Installment maths (shared with the customer calculator)            */
/* ------------------------------------------------------------------ */

export const INSTALLMENT_MONTHS = [6, 12, 18, 24] as const;

/** Interest-free monthly payment for a price, down payment and duration. */
export function installmentMonthlyPayment(
  price: number,
  downPayment: number,
  months: number,
): number {
  const remaining = Math.max(0, price - downPayment);
  return Math.ceil(remaining / Math.max(1, months));
}

/** The remaining amount financed after the down payment. */
export function installmentRemaining(price: number, downPayment: number): number {
  return Math.max(0, price - downPayment);
}

/* ------------------------------------------------------------------ */
/*  Formatting                                                         */
/* ------------------------------------------------------------------ */

export function formatInstallmentDate(ts: number): string {
  return new Date(ts).toLocaleDateString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatInstallmentDateTime(ts: number): string {
  return new Date(ts).toLocaleString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ------------------------------------------------------------------ */
/*  New-request alert tracking (per admin browser)                     */
/* ------------------------------------------------------------------ */

const SEEN_KEY = "telbaghdad-installments-seen";

export function getSeenNewInstallments(): number {
  const raw = Number(localStorage.getItem(SEEN_KEY));
  return Number.isFinite(raw) ? raw : 0;
}

export function setSeenNewInstallments(count: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(count));
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/*  CSV / Excel export                                                 */
/* ------------------------------------------------------------------ */

export function exportInstallmentsCsv(requests: InstallmentRequest[]) {
  const header = [
    "رقم الطلب",
    "الاسم",
    "الهاتف",
    "المحافظة",
    "المنتج",
    "سعر المنتج",
    "الدفعة الأولى",
    "المدة (شهر)",
    "القسط الشهري",
    "الحالة",
    "التاريخ",
  ];
  const esc = (v: string | number | undefined | null) =>
    `"${String(v ?? "").replace(/\"/g, '""')}"`;

  const rows = requests.map((r) =>
    [
      r.requestNumber,
      r.customer.fullName,
      r.customer.phone,
      r.customer.province,
      r.installment.productName,
      r.installment.productPrice,
      r.installment.downPayment,
      r.installment.months,
      r.installment.monthlyPayment,
      INSTALLMENT_STATUS_LABELS[r.status],
      formatInstallmentDateTime(r._creationTime),
    ]
      .map(esc)
      .join(","),
  );

  const csv = `\uFEFF${[header.map(esc).join(","), ...rows].join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `installments-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  Print (self-contained printable window)                            */
/* ------------------------------------------------------------------ */

export function printInstallmentRequest(request: InstallmentRequest) {
  const w = window.open("", "_blank", "width=860,height=760");
  if (!w) return;

  const docs = (request.documents ?? [])
    .map(
      (d, i) =>
        `<a href="${d.url}" target="_blank" style="color:#C62828;text-decoration:none;font-weight:700">المستند ${i + 1} — ${d.name}</a>`,
    )
    .join(" · ");

  const timeline = (request.statusHistory ?? [])
    .map(
      (e, i) => `
      <div style="display:flex;gap:12px;align-items:flex-start;${i === 0 ? "" : "margin-top:8px"}">
        <span style="width:10px;height:10px;border-radius:50%;background:${i === 0 ? "#C62828" : "#D4AF37"};margin-top:5px;flex-shrink:0"></span>
        <div style="flex:1">
          <div style="font-weight:700;font-size:13px">${INSTALLMENT_STATUS_LABELS[e.status]}</div>
          <div style="font-size:11px;color:#888">${formatInstallmentDateTime(e.at)}${e.note ? ` — ${e.note}` : ""}</div>
        </div>
      </div>`,
    )
    .join("");

  w.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8" />
<title>طلب تقسيط ${request.requestNumber} — تل بغداد</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Cairo","Segoe UI",Tahoma,sans-serif; color:#1c1917; margin:0; padding:32px; background:#f5f5f4; }
  .sheet { max-width: 720px; margin: 0 auto; background:#fff; border-radius:16px; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,.08); }
  .head { background: linear-gradient(135deg,#C62828,#e53935); color:#fff; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; }
  .head .brand { font-size:20px; font-weight:900; }
  .head .sub { font-size:12px; opacity:.85; }
  .num { background: rgba(255,255,255,.15); border:1px dashed rgba(255,255,255,.5); border-radius:10px; padding:8px 16px; font-weight:800; }
  .body { padding: 24px 32px; }
  h4 { margin: 18px 0 8px; font-size:13px; color:#C62828; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  .kv td { padding:5px 0; border-bottom:1px solid #f4f0f0; }
  .kv td:first-child { color:#78716c; width:38%; }
  .kv td:last-child { font-weight:700; }
  .grand { font-size:18px; font-weight:900; color:#C62828; border-top:2px dashed #e5e0e0; }
  .info { display:grid; grid-template-columns:1fr 1fr; gap:16px; font-size:13px; }
  .box { background:#faf9f8; border:1px solid #f0ecec; border-radius:12px; padding:14px 16px; }
  .box b { display:block; margin-bottom:6px; color:#C62828; font-size:12px; }
  .docs { background:#faf9f8; border:1px solid #f0ecec; border-radius:12px; padding:14px 16px; font-size:12px; }
  .foot { text-align:center; font-size:11px; color:#a8a29e; padding: 16px 32px 24px; }
  .stamp { display:inline-block; margin-top:12px; border:2px solid #C62828; color:#C62828; border-radius:8px; padding:6px 18px; font-weight:900; letter-spacing:2px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">تل بغداد للتقنيات الحديثة</div>
        <div class="sub">طلب تقسيط — ${formatInstallmentDateTime(request._creationTime)}</div>
      </div>
      <div class="num">${request.requestNumber}</div>
    </div>
    <div class="body">
      <div class="info">
        <div class="box">
          <b>بيانات العميل</b>
          <p><strong>${request.customer.fullName}</strong></p>
          <p>${request.customer.phone}</p>
          <p>${request.customer.province} — ${request.customer.city}</p>
          <p>${request.customer.address}</p>
        </div>
        <div class="box">
          <b>البيانات المالية</b>
          <p>الهوية الوطنية: <strong dir="ltr">${request.financial.nationalId}</strong></p>
          <p>الوظيفة: ${request.financial.job}</p>
          <p>جهة العمل: ${request.financial.employer}</p>
          <p>الراتب الشهري: ${formatIQD(request.financial.monthlySalary)}</p>
        </div>
      </div>

      <h4>تفاصيل التقسيط</h4>
      <table class="kv">
        <tbody>
          <tr><td>المنتج</td><td>${request.installment.productName}</td></tr>
          <tr><td>سعر المنتج</td><td>${formatIQD(request.installment.productPrice)}</td></tr>
          <tr><td>الدفعة الأولى</td><td>${formatIQD(request.installment.downPayment)}</td></tr>
          <tr><td>مدة التقسيط</td><td>${request.installment.months} شهر</td></tr>
          <tr class="grand"><td>القسط الشهري</td><td>${formatIQD(request.installment.monthlyPayment)}</td></tr>
        </tbody>
      </table>

      ${docs ? `<h4>المستندات المرفقة</h4><div class="docs">${docs}</div>` : ""}

      <h4>حالة الطلب</h4>
      <div style="background:#faf9f8;border:1px solid #f0ecec;border-radius:12px;padding:14px 16px">${timeline}</div>

      ${request.notes ? `<h4>ملاحظات العميل</h4><p style="font-size:13px">${request.notes}</p>` : ""}

      <div style="text-align:center">
        <span class="stamp">${INSTALLMENT_STATUS_LABELS[request.status]}</span>
      </div>
    </div>
    <div class="foot">شكراً لثقتكم — تل بغداد للتقنيات الحديثة · كربلاء · 07736317779</div>
  </div>
</body>
</html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 350);
}

/** WhatsApp deep link to an installment applicant (support channel). */
export function waInstallmentLink(
  request: Pick<InstallmentRequest, "customer" | "requestNumber">,
): string {
  return waCustomerLink(
    request.customer.phone,
    `مرحباً ${request.customer.fullName} 👋، بخصوص طلب التقسيط رقم ${request.requestNumber}`,
  );
}

import type { Doc } from "@/convex/_generated/dataModel";
import type {
  WarrantyClaimStatus,
  WarrantyStatus,
} from "@/convex/schema";
import { qrDataUrl } from "./repairs-utils";

export type WarrantyDoc = Doc<"warranties">;
export type WarrantyClaimDoc = Doc<"warrantyClaims">;

/* ------------------------------------------------------------------ */
/*  Statuses                                                           */
/* ------------------------------------------------------------------ */

export const WARRANTY_STATUSES: {
  value: WarrantyStatus;
  label: string;
  badge: string;
  dot: string;
}[] = [
  {
    value: "active",
    label: "ساري",
    badge: "bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/25",
    dot: "bg-emerald-600",
  },
  {
    value: "expiring_soon",
    label: "ينتهي قريباً",
    badge: "bg-gold/15 text-gold-deep ring-1 ring-gold/35",
    dot: "bg-gold",
  },
  {
    value: "expired",
    label: "منتهي",
    badge: "bg-ink/8 text-ink/60 ring-1 ring-ink/15",
    dot: "bg-ink/50",
  },
  {
    value: "void",
    label: "ملغي",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
  },
];

export const WARRANTY_STATUS_LABELS: Record<WarrantyStatus, string> =
  Object.fromEntries(
    WARRANTY_STATUSES.map((s) => [s.value, s.label]),
  ) as Record<WarrantyStatus, string>;

export function warrantyStatusMeta(status: WarrantyStatus) {
  return (
    WARRANTY_STATUSES.find((s) => s.value === status) ?? WARRANTY_STATUSES[0]
  );
}

export const CLAIM_STATUSES: {
  value: WarrantyClaimStatus;
  label: string;
  badge: string;
  dot: string;
}[] = [
  {
    value: "pending",
    label: "قيد المراجعة",
    badge: "bg-sky-600/10 text-sky-700 ring-1 ring-sky-600/25",
    dot: "bg-sky-600",
  },
  {
    value: "approved",
    label: "موافقة",
    badge: "bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/25",
    dot: "bg-emerald-600",
  },
  {
    value: "rejected",
    label: "مرفوضة",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
  },
  {
    value: "repaired",
    label: "تم الإصلاح",
    badge: "bg-cyan-700/10 text-cyan-800 ring-1 ring-cyan-700/25",
    dot: "bg-cyan-700",
  },
  {
    value: "replaced",
    label: "تم الاستبدال",
    badge: "bg-violet-600/10 text-violet-700 ring-1 ring-violet-600/25",
    dot: "bg-violet-600",
  },
  {
    value: "closed",
    label: "مغلقة",
    badge: "bg-ink/8 text-ink/60 ring-1 ring-ink/15",
    dot: "bg-ink/50",
  },
];

export const CLAIM_STATUS_LABELS: Record<WarrantyClaimStatus, string> =
  Object.fromEntries(
    CLAIM_STATUSES.map((s) => [s.value, s.label]),
  ) as Record<WarrantyClaimStatus, string>;

export function claimStatusMeta(status: WarrantyClaimStatus) {
  return CLAIM_STATUSES.find((s) => s.value === status) ?? CLAIM_STATUSES[0];
}

/** Labels for warranty timeline event keys. */
export const TIMELINE_LABELS: Record<string, string> = {
  activated: "تفعيل الضمان",
  updated: "تحديث السجل",
  claim_submitted: "فتح مطالبة",
  claim_approved: "الموافقة على المطالبة",
  claim_rejected: "رفض المطالبة",
  claim_repaired: "إصلاح الجهاز",
  device_replaced: "استبدال الجهاز",
  claim_closed: "إغلاق المطالبة",
};

export function timelineLabel(key: string): string {
  return TIMELINE_LABELS[key] ?? key;
}

/* ------------------------------------------------------------------ */
/*  Formatting & remaining days                                        */
/* ------------------------------------------------------------------ */

export function formatWarrantyDate(ts: number): string {
  return new Date(ts).toLocaleDateString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatWarrantyDateTime(ts: number): string {
  return new Date(ts).toLocaleString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Remaining warranty days (0 when expired/void). */
export function warrantyDaysRemaining(
  warranty: Pick<WarrantyDoc, "warrantyEndDate" | "status">,
): number {
  if (warranty.status === "void") return 0;
  const ms = warranty.warrantyEndDate - Date.now();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

/* ------------------------------------------------------------------ */
/*  New-claim alert tracking (per admin browser)                       */
/* ------------------------------------------------------------------ */

const SEEN_KEY = "telbaghdad-warranty-claims-seen";

export function getSeenWarrantyClaims(): number {
  const raw = Number(localStorage.getItem(SEEN_KEY));
  return Number.isFinite(raw) ? raw : 0;
}

export function setSeenWarrantyClaims(count: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(count));
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/*  CSV / Excel export                                                 */
/* ------------------------------------------------------------------ */

export function exportWarrantiesCsv(warranties: WarrantyDoc[]) {
  const header = [
    "رقم الضمان",
    "اسم العميل",
    "الهاتف",
    "المنتج",
    "الماركة",
    "IMEI/سيريل",
    "رقم الفاتورة",
    "تاريخ الشراء",
    "بداية الضمان",
    "نهاية الضمان",
    "المدة (شهر)",
    "الحالة",
    "ملاحظات",
  ];
  const esc = (v: string | number | undefined | null) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;

  const rows = warranties.map((w) =>
    [
      w.warrantyNumber,
      w.customerName,
      w.customerPhone,
      w.productName,
      w.brand ?? "",
      w.serialNumber ?? "",
      w.invoiceNumber,
      formatWarrantyDate(w.purchaseDate),
      formatWarrantyDate(w.warrantyStartDate),
      formatWarrantyDate(w.warrantyEndDate),
      w.warrantyMonths,
      WARRANTY_STATUS_LABELS[w.status],
      w.notes ?? "",
    ]
      .map(esc)
      .join(","),
  );

  const csv = `\uFEFF${[header.map(esc).join(","), ...rows].join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `warranties-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  Printable warranty certificate                                     */
/* ------------------------------------------------------------------ */

export async function printWarrantyCertificate(
  warranty: WarrantyDoc,
  claims: WarrantyClaimDoc[],
) {
  const w = window.open("", "_blank", "width=860,height=760");
  if (!w) return;

  const remaining = warrantyDaysRemaining(warranty);
  const qr = await qrDataUrl(
    `${window.location.origin}/warranty?number=${encodeURIComponent(
      warranty.warrantyNumber,
    )}`,
    220,
  ).catch(() => "");

  const timeline = (warranty.timeline ?? [])
    .map(
      (e, i) => `
      <div style="display:flex;gap:12px;align-items:flex-start;${i === 0 ? "" : "margin-top:8px"}">
        <span style="width:10px;height:10px;border-radius:50%;background:${i === 0 ? "#C62828" : "#D4AF37"};margin-top:5px;flex-shrink:0"></span>
        <div style="flex:1">
          <div style="font-weight:700;font-size:13px">${timelineLabel(e.status)}</div>
          <div style="font-size:11px;color:#888">${formatWarrantyDateTime(e.at)}${e.byName ? ` — ${e.byName}` : ""}${e.note ? ` — ${e.note}` : ""}</div>
        </div>
      </div>`,
    )
    .join("");

  const claimRows = claims
    .map(
      (c) => `<tr>
        <td style="padding:6px 0;border-bottom:1px solid #f4f0f0;font-weight:700">${c.claimNumber}</td>
        <td style="padding:6px 0;border-bottom:1px solid #f4f0f0">${CLAIM_STATUS_LABELS[c.status]}</td>
        <td style="padding:6px 0;border-bottom:1px solid #f4f0f0">${c.issue}</td>
        <td style="padding:6px 0;border-bottom:1px solid #f4f0f0">${c.resolution ?? "—"}</td>
      </tr>`,
    )
    .join("");

  w.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8" />
<title>شهادة ضمان ${warranty.warrantyNumber} — تل بغداد</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Cairo","Segoe UI",Tahoma,sans-serif; color:#1c1917; margin:0; padding:32px; background:#f5f5f4; }
  .sheet { max-width: 760px; margin: 0 auto; background:#fff; border-radius:16px; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,.08); }
  .head { background: linear-gradient(135deg,#C62828,#e53935); color:#fff; padding:26px 32px; display:flex; justify-content:space-between; align-items:center; gap:16px; }
  .head .brand { font-size:20px; font-weight:900; }
  .head .sub { font-size:12px; opacity:.85; }
  .num { background: rgba(255,255,255,.15); border:1px dashed rgba(255,255,255,.5); border-radius:10px; padding:8px 16px; font-weight:800; font-size:14px; }
  .body { padding: 26px 32px; }
  h4 { margin: 20px 0 8px; font-size:13px; color:#C62828; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  .kv td { padding:5px 0; border-bottom:1px solid #f4f0f0; }
  .kv td:first-child { color:#78716c; width:38%; }
  .kv td:last-child { font-weight:700; }
  .info { display:grid; grid-template-columns:1fr 1fr; gap:16px; font-size:13px; }
  .box { background:#faf9f8; border:1px solid #f0ecec; border-radius:12px; padding:14px 16px; }
  .box b { display:block; margin-bottom:6px; color:#C62828; font-size:12px; }
  .box p { margin:3px 0; color:#44403c; }
  .terms { background:#fff8ec; border:1px solid #f0dfb8; border-radius:12px; padding:14px 16px; font-size:12.5px; line-height:1.8; color:#5b4a1f; }
  .status-pill { display:inline-block; padding:6px 16px; border-radius:999px; font-weight:800; font-size:13px; }
  .foot { text-align:center; font-size:11px; color:#a8a29e; padding: 16px 32px 24px; }
  .stamp { display:inline-block; margin-top:12px; border:2px solid #C62828; color:#C62828; border-radius:8px; padding:6px 18px; font-weight:900; letter-spacing:2px; }
  .qr { text-align:center; margin-top:18px; }
  .qr img { width:150px; height:150px; }
  .qr p { font-size:11px; color:#a8a29e; margin-top:4px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">تل بغداد للتقنيات الحديثة</div>
        <div class="sub">شهادة ضمان إلكترونية — تم تفعيلها ${formatWarrantyDateTime(warranty.warrantyStartDate)}</div>
      </div>
      <div class="num">${warranty.warrantyNumber}</div>
    </div>
    <div class="body">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
        <span class="status-pill" style="background:${warranty.status === "active" ? "#e7f6ee;color:#047857" : warranty.status === "expiring_soon" ? "#fdf3e0;color:#92600a" : warranty.status === "expired" ? "#f2f1f0;color:#78716c" : "#fdeaea;color:#C62828"};border:1px solid ${warranty.status === "active" ? "#a7f3d0" : warranty.status === "expiring_soon" ? "#f0d9a8" : warranty.status === "expired" ? "#e7e5e4" : "#f5c6c6"}">${WARRANTY_STATUS_LABELS[warranty.status]}</span>
        <div style="text-align:end">
          <div style="font-size:12px;color:#78716c">الأيام المتبقية</div>
          <div style="font-size:22px;font-weight:900;color:#C62828">${remaining} يوم</div>
        </div>
      </div>

      <h4>المنتج</h4>
      <div style="display:flex;gap:16px;align-items:center">
        ${warranty.productImage ? `<img src="${warranty.productImage}" alt="${warranty.productName}" style="width:72px;height:72px;object-fit:cover;border-radius:12px;border:1px solid #f0ecec" />` : ""}
        <table class="kv" style="flex:1">
          <tbody>
            <tr><td>اسم المنتج</td><td>${warranty.productName}</td></tr>
            <tr><td>الماركة</td><td>${warranty.brand ?? "—"}</td></tr>
            <tr><td>IMEI / الرقم التسلسلي</td><td dir="ltr" style="text-align:right">${warranty.serialNumber ?? "—"}</td></tr>
          </tbody>
        </table>
      </div>

      <div class="info" style="margin-top:8px">
        <div class="box">
          <b>بيانات العميل</b>
          <p><strong>${warranty.customerName}</strong></p>
          <p dir="ltr">${warranty.customerPhone}</p>
        </div>
        <div class="box">
          <b>فاتورة الشراء</b>
          <p><strong>${warranty.invoiceNumber}</strong></p>
          <p>تاريخ الشراء: ${formatWarrantyDate(warranty.purchaseDate)}</p>
        </div>
      </div>

      <h4>فترة الضمان</h4>
      <table class="kv">
        <tbody>
          <tr><td>بداية الضمان</td><td>${formatWarrantyDate(warranty.warrantyStartDate)}</td></tr>
          <tr><td>نهاية الضمان</td><td>${formatWarrantyDate(warranty.warrantyEndDate)}</td></tr>
          <tr><td>مدة الضمان</td><td>${warranty.warrantyMonths} شهر</td></tr>
        </tbody>
      </table>

      <h4>شروط وأحكام الضمان</h4>
      <div class="terms">${warranty.terms ?? ""}</div>

      ${claims.length > 0 ? `
        <h4>سجل المطالبات</h4>
        <table>
          <thead>
            <tr style="font-size:11px;color:#78716c;text-align:right">
              <th style="padding:6px 0">الرقم</th><th>الحالة</th><th>المشكلة</th><th>المعالجة</th>
            </tr>
          </thead>
          <tbody>${claimRows}</tbody>
        </table>` : ""}

      <h4>مسار الضمان</h4>
      <div style="background:#faf9f8;border:1px solid #f0ecec;border-radius:12px;padding:14px 16px">${timeline}</div>

      <div class="qr">
        ${qr ? `<img src="${qr}" alt="QR" />` : ""}
        <p>امسح الرمز للتحقق من الضمان · ${warranty.warrantyNumber}</p>
      </div>

      <div style="text-align:center">
        <span class="stamp">${WARRANTY_STATUS_LABELS[warranty.status]}</span>
      </div>
    </div>
    <div class="foot">شكراً لثقتكم — تل بغداد للتقنيات الحديثة · كربلاء · 07736317779</div>
  </div>
</body>
</html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}

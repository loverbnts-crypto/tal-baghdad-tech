import type { Doc } from "@/convex/_generated/dataModel";
import type { RepairStatus } from "@/convex/schema";
import { formatIQD, waCustomerLink } from "./orders-utils";

// Re-export the shared IQD formatter for admin pages that import from here.
export { formatIQD };

export type RepairRequest = Doc<"repairRequests">;

/* ------------------------------------------------------------------ */
/*  Statuses                                                           */
/* ------------------------------------------------------------------ */

export const REPAIR_STATUSES: {
  value: RepairStatus;
  label: string;
  badge: string;
  dot: string;
}[] = [
  {
    value: "received",
    label: "مستلم",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
  },
  {
    value: "waiting_inspection",
    label: "بانتظار الفحص",
    badge: "bg-sky-600/10 text-sky-700 ring-1 ring-sky-600/25",
    dot: "bg-sky-600",
  },
  {
    value: "inspection_complete",
    label: "اكتمل الفحص",
    badge: "bg-violet-600/10 text-violet-700 ring-1 ring-violet-600/25",
    dot: "bg-violet-600",
  },
  {
    value: "waiting_approval",
    label: "بانتظار موافقة العميل",
    badge: "bg-gold/15 text-gold-deep ring-1 ring-gold/30",
    dot: "bg-gold",
  },
  {
    value: "waiting_parts",
    label: "بانتظار القطع",
    badge: "bg-orange-600/10 text-orange-700 ring-1 ring-orange-600/25",
    dot: "bg-orange-600",
  },
  {
    value: "under_repair",
    label: "قيد الإصلاح",
    badge: "bg-cyan-700/10 text-cyan-800 ring-1 ring-cyan-700/25",
    dot: "bg-cyan-700",
  },
  {
    value: "quality_check",
    label: "فحص الجودة",
    badge: "bg-indigo-600/10 text-indigo-700 ring-1 ring-indigo-600/25",
    dot: "bg-indigo-600",
  },
  {
    value: "ready_pickup",
    label: "جاهز للاستلام",
    badge: "bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/25",
    dot: "bg-emerald-600",
  },
  {
    value: "delivered",
    label: "تم التسليم",
    badge: "bg-emerald-700/10 text-emerald-800 ring-1 ring-emerald-700/25",
    dot: "bg-emerald-700",
  },
  {
    value: "cancelled",
    label: "ملغي",
    badge: "bg-ink/8 text-ink/60 ring-1 ring-ink/15",
    dot: "bg-ink/50",
  },
];

export const REPAIR_STATUS_LABELS: Record<RepairStatus, string> =
  Object.fromEntries(
    REPAIR_STATUSES.map((s) => [s.value, s.label]),
  ) as Record<RepairStatus, string>;

export function repairStatusMeta(status: RepairStatus) {
  return REPAIR_STATUSES.find((s) => s.value === status) ?? REPAIR_STATUSES[0];
}

/* ------------------------------------------------------------------ */
/*  Device types & problem categories                                  */
/* ------------------------------------------------------------------ */

export const DEVICE_TYPES: { value: string; label: string }[] = [
  { value: "phone", label: "هاتف" },
  { value: "tablet", label: "جهاز لوحي" },
  { value: "laptop", label: "لابتوب" },
  { value: "smart_watch", label: "ساعة ذكية" },
  { value: "other", label: "جهاز آخر" },
];

export function deviceTypeLabel(value: string): string {
  return DEVICE_TYPES.find((d) => d.value === value)?.label ?? value;
}

export const PROBLEM_CATEGORIES = [
  "شاشة مكسورة",
  "بطارية",
  "كاميرا",
  "مكبر الصوت / السماعة",
  "منفذ الشحن",
  "الأزرار / اللمس",
  "لوحة أم / أعطال إلكترونية",
  "توقف عن العمل",
  "مشكلة برمجيات",
  "ماء / رطوبة",
  "أخرى",
];

export const ACCESSORY_OPTIONS = [
  "الشاحن",
  "العلبة",
  "شريحة SIM",
  "غطاء الحماية",
  "سماعة",
  "أخرى",
];

export const WARRANTY_STATUSES = [
  "ضمن الضمان",
  "خارج الضمان",
  "غير معروف",
];

/* ------------------------------------------------------------------ */
/*  Formatting                                                         */
/* ------------------------------------------------------------------ */

export function formatRepairDate(ts: number): string {
  return new Date(ts).toLocaleDateString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatRepairDateTime(ts: number): string {
  return new Date(ts).toLocaleString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "3 أيام · 4 ساعات" — duration between two timestamps, Arabic. */
export function formatRepairDuration(from: number, to: number): string {
  if (!from || !to || to <= from) return "—";
  const mins = Math.floor((to - from) / 60_000);
  const days = Math.floor(mins / (24 * 60));
  const hours = Math.floor((mins % (24 * 60)) / 60);
  if (days > 0) return `${days} يوم${days > 2 ? "" : "ان"} · ${hours} ساعة`;
  return `${hours} ساعة · ${mins % 60} دقيقة`;
}

/* ------------------------------------------------------------------ */
/*  New-request alert tracking (per admin browser)                     */
/* ------------------------------------------------------------------ */

const SEEN_KEY = "telbaghdad-repairs-seen";

export function getSeenNewRepairs(): number {
  const raw = Number(localStorage.getItem(SEEN_KEY));
  return Number.isFinite(raw) ? raw : 0;
}

export function setSeenNewRepairs(count: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(count));
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/*  QR helper (client-side, no external API)                           */
/* ------------------------------------------------------------------ */

import QRCode from "qrcode";

/** Renders a QR code as a data URL for the given text (e.g. tracking URL). */
export async function qrDataUrl(text: string, size = 240): Promise<string> {
  return await QRCode.toDataURL(text, {
    width: size,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#1c1917", light: "#ffffff" },
  });
}

/** Public tracking URL for a repair request (used by the QR + share). */
export function repairTrackUrl(requestNumber: string): string {
  return `${window.location.origin}/repair-track?number=${encodeURIComponent(requestNumber)}`;
}

/* ------------------------------------------------------------------ */
/*  CSV / Excel export                                                 */
/* ------------------------------------------------------------------ */

export function exportRepairsCsv(repairs: RepairRequest[]) {
  const header = [
    "رقم الطلب",
    "الاسم",
    "الهاتف",
    "المحافظة",
    "الجهاز",
    "الماركة",
    "الموديل",
    "IMEI/سيريل",
    "المشكلة",
    "الفني",
    "الحالة",
    "التكلفة التقديرية",
    "التكلفة النهائية",
    "تاريخ الاستلام",
    "تاريخ التسليم",
  ];
  const esc = (v: string | number | undefined | null) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;

  const rows = repairs.map((r) =>
    [
      r.requestNumber,
      r.customer.fullName,
      r.customer.phone,
      r.customer.governorate,
      deviceTypeLabel(r.device.type),
      r.device.brand,
      r.device.model,
      r.device.imei ?? r.device.serial ?? "",
      r.problem.category,
      r.technicianName ?? "",
      REPAIR_STATUS_LABELS[r.status],
      r.estimatedCost ?? "",
      r.finalCost ?? "",
      formatRepairDateTime(r._creationTime),
      r.completedAt ? formatRepairDateTime(r.completedAt) : "",
    ]
      .map(esc)
      .join(","),
  );

  const csv = `\uFEFF${[header.map(esc).join(","), ...rows].join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `repairs-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  Printable documents (invoice / receipt / pickup)                   */
/* ------------------------------------------------------------------ */

export type RepairPrintDoc = "invoice" | "receipt" | "pickup";

function repairDocMeta(type: RepairPrintDoc) {
  switch (type) {
    case "invoice":
      return { title: "فاتورة صيانة", sub: "فاتورة إصلاح جهاز" };
    case "receipt":
      return { title: "إيصال استلام", sub: "إيصال استلام جهاز للصيانة" };
    case "pickup":
      return { title: "إيصال تسليم", sub: "إيصال تسليم جهاز بعد الصيانة" };
  }
}

export function printRepairDocument(repair: RepairRequest, type: RepairPrintDoc) {
  const meta = repairDocMeta(type);
  const w = window.open("", "_blank", "width=860,height=760");
  if (!w) return;

  const accessories = (repair.problem.accessories ?? []).join("، ");

  const images = (repair.images ?? [])
    .map(
      (img, i) =>
        `<a href="${img.url}" target="_blank" style="color:#C62828;text-decoration:none;font-weight:700">الصورة ${i + 1} — ${img.name}</a>`,
    )
    .join(" · ");

  const timeline = (repair.statusHistory ?? [])
    .map(
      (e, i) => `
      <div style="display:flex;gap:12px;align-items:flex-start;${i === 0 ? "" : "margin-top:8px"}">
        <span style="width:10px;height:10px;border-radius:50%;background:${i === 0 ? "#C62828" : "#D4AF37"};margin-top:5px;flex-shrink:0"></span>
        <div style="flex:1">
          <div style="font-weight:700;font-size:13px">${REPAIR_STATUS_LABELS[e.status]}</div>
          <div style="font-size:11px;color:#888">${formatRepairDateTime(e.at)}${e.byName ? ` — ${e.byName}` : ""}${e.note ? ` — ${e.note}` : ""}</div>
        </div>
      </div>`,
    )
    .join("");

  const costRows = (repair.costBreakdown ?? [])
    .map(
      (c) => `<tr><td>${c.label}</td><td style="text-align:end">${formatIQD(c.amount)}</td></tr>`,
    )
    .join("");

  const finalCost = repair.finalCost ?? repair.estimatedCost;

  w.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8" />
<title>${meta.title} ${repair.requestNumber} — تل بغداد</title>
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
  .box p { margin:3px 0; color:#44403c; }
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
        <div class="sub">${meta.sub} — ${formatRepairDateTime(repair._creationTime)}</div>
      </div>
      <div class="num">${repair.requestNumber}</div>
    </div>
    <div class="body">
      <div class="info">
        <div class="box">
          <b>بيانات العميل</b>
          <p><strong>${repair.customer.fullName}</strong></p>
          <p>${repair.customer.phone}${repair.customer.altPhone ? ` — ${repair.customer.altPhone}` : ""}</p>
          <p>${repair.customer.governorate} — ${repair.customer.city}</p>
          <p>${repair.customer.address}</p>
        </div>
        <div class="box">
          <b>بيانات الجهاز</b>
          <p>${deviceTypeLabel(repair.device.type)} — ${repair.device.brand} ${repair.device.model}</p>
          <p>اللون: ${repair.device.color || "—"}</p>
          <p>IMEI / سيريل: <span dir="ltr">${repair.device.imei || repair.device.serial || "—"}</span></p>
          <p>الضمان: ${repair.device.warrantyStatus || "—"}</p>
        </div>
      </div>

      <h4>المشكلة</h4>
      <div class="box">
        <p><strong>${repair.problem.category}</strong></p>
        <p style="font-size:12.5px;line-height:1.7">${repair.problem.description}</p>
        ${accessories ? `<p style="font-size:11.5px;color:#78716c">الإكسسوارات المستلمة: ${accessories}</p>` : ""}
      </div>

      ${images ? `<h4>الصور المرفقة</h4><div class="docs">${images}</div>` : ""}

      ${repair.technicianName ? `
        <h4>الفني المسؤول</h4>
        <div class="box">
          <p><strong>${repair.technicianName}</strong></p>
          ${repair.assignedAt ? `<p style="font-size:11.5px;color:#78716c">أُسند بتاريخ ${formatRepairDateTime(repair.assignedAt)}</p>` : ""}
        </div>` : ""}

      ${finalCost ? `
        <h4>التكلفة</h4>
        <table class="kv">
          <tbody>
            ${costRows || ""}
            <tr class="grand"><td>${type === "invoice" ? "الإجمالي المستحق" : "التكلفة"}</td><td>${formatIQD(finalCost)}</td></tr>
          </tbody>
        </table>` : ""}

      <h4>مسار الصيانة</h4>
      <div style="background:#faf9f8;border:1px solid #f0ecec;border-radius:12px;padding:14px 16px">${timeline}</div>

      ${repair.notes ? `<h4>ملاحظات العميل</h4><p style="font-size:13px">${repair.notes}</p>` : ""}

      <div style="text-align:center">
        <span class="stamp">${REPAIR_STATUS_LABELS[repair.status]}</span>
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

/** WhatsApp deep link to a repair customer (support channel). */
export function waRepairLink(
  repair: Pick<RepairRequest, "customer" | "requestNumber">,
): string {
  return waCustomerLink(
    repair.customer.phone,
    `مرحباً ${repair.customer.fullName} 👋، بخصوص طلب الصيانة رقم ${repair.requestNumber}`,
  );
}

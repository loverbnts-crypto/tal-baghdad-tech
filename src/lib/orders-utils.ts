import type { Doc } from "@/convex/_generated/dataModel";
import type { OrderStatus, PaymentMethod } from "@/convex/schema";

export type Order = Doc<"orders">;

/* ------------------------------------------------------------------ */
/*  Order statuses                                                     */
/* ------------------------------------------------------------------ */

export const ORDER_STATUSES: {
  value: OrderStatus;
  label: string;
  badge: string;
  dot: string;
}[] = [
  {
    value: "new",
    label: "جديد",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
  },
  {
    value: "confirmed",
    label: "مؤكد",
    badge: "bg-sky-600/10 text-sky-700 ring-1 ring-sky-600/25",
    dot: "bg-sky-600",
  },
  {
    value: "preparing",
    label: "قيد التجهيز",
    badge: "bg-violet-600/10 text-violet-700 ring-1 ring-violet-600/25",
    dot: "bg-violet-600",
  },
  {
    value: "shipped",
    label: "تم الشحن",
    badge: "bg-gold/15 text-gold-deep ring-1 ring-gold/30",
    dot: "bg-gold",
  },
  {
    value: "delivered",
    label: "تم التسليم",
    badge: "bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/25",
    dot: "bg-emerald-600",
  },
  {
    value: "cancelled",
    label: "ملغي",
    badge: "bg-ink/8 text-ink/60 ring-1 ring-ink/15",
    dot: "bg-ink/50",
  },
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> =
  Object.fromEntries(ORDER_STATUSES.map((s) => [s.value, s.label])) as Record<
    OrderStatus,
    string
  >;

export function orderStatusMeta(status: OrderStatus) {
  return (
    ORDER_STATUSES.find((s) => s.value === status) ?? ORDER_STATUSES[0]
  );
}

/* ------------------------------------------------------------------ */
/*  Payment methods                                                    */
/* ------------------------------------------------------------------ */

export const PAYMENT_METHODS: {
  value: PaymentMethod;
  label: string;
  hint: string;
}[] = [
  { value: "cod", label: "الدفع عند الاستلام", hint: "ادفع نقداً عند وصول طلبك" },
  { value: "bank_transfer", label: "تحويل بنكي", hint: "قريباً" },
  { value: "zain_cash", label: "زين كاش", hint: "قريباً" },
  { value: "asia_hawala", label: "آسيا حوالة", hint: "قريباً" },
  { value: "wallet", label: "محافظ رقمية", hint: "قريباً" },
];

export const PAYMENT_LABELS: Record<PaymentMethod, string> =
  Object.fromEntries(
    PAYMENT_METHODS.map((p) => [p.value, p.label]),
  ) as Record<PaymentMethod, string>;

export const COD_ONLY: PaymentMethod = "cod";

/* ------------------------------------------------------------------ */
/*  Delivery                                                           */
/* ------------------------------------------------------------------ */

export const DELIVERY_OPTIONS = [
  {
    value: "karbala",
    label: "كربلاء",
    eta: "التوصيل خلال 24 ساعة",
  },
  {
    value: "other",
    label: "بقية المحافظات",
    eta: "2 - 5 أيام عمل",
  },
] as const;

export type DeliveryValue = (typeof DELIVERY_OPTIONS)[number]["value"];

export function deliveryLabel(value: string): string {
  return (
    DELIVERY_OPTIONS.find((d) => d.value === value)?.label ?? value
  );
}

export function deliveryEta(value: string): string {
  return DELIVERY_OPTIONS.find((d) => d.value === value)?.eta ?? "";
}

/* ------------------------------------------------------------------ */
/*  Governorates                                                       */
/* ------------------------------------------------------------------ */

export const GOVERNORATES = [
  "بغداد",
  "كربلاء",
  "النجف",
  "البصرة",
  "نينوى (الموصل)",
  "أربيل",
  "السليمانية",
  "دهوك",
  "بابل",
  "واسط",
  "ذي قار",
  "ميسان",
  "المثنى",
  "القادسية (الديوانية)",
  "كركوك",
  "صلاح الدين",
  "ديالى",
  "الأنبار",
  "حلبجة",
];

/* ------------------------------------------------------------------ */
/*  Formatting                                                         */
/* ------------------------------------------------------------------ */

export function formatOrderDate(ts: number): string {
  return new Date(ts).toLocaleDateString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatOrderDateTime(ts: number): string {
  return new Date(ts).toLocaleString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatIQD(amount: number): string {
  return `${Math.round(amount).toLocaleString("en-US")} د.ع`;
}

/* ------------------------------------------------------------------ */
/*  Notification sound (Web Audio — no asset needed)                   */
/* ------------------------------------------------------------------ */

let audioContext: AudioContext | null = null;

/** Pleasant two-tone chime for new orders. Browsers require a user gesture
 *  before audio can play; the admin will have interacted by then. */
export function playNewOrderSound() {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;
    audioContext ??= new Ctor();
    const ctx = audioContext;

    const notes = [880, 1174.66, 1567.98]; // A5 · D6 · G6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.13;
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  } catch {
    // Audio is never critical — ignore any failure.
  }
}

/** Track the last seen "new orders" count and chime when it rises. */
const SEEN_KEY = "telbaghdad-orders-seen";

export function getSeenNewOrders(): number {
  const raw = Number(localStorage.getItem(SEEN_KEY));
  return Number.isFinite(raw) ? raw : 0;
}

export function setSeenNewOrders(count: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(count));
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/*  CSV export                                                         */
/* ------------------------------------------------------------------ */

export function exportOrdersCsv(orders: Order[]) {
  const header = [
    "رقم الطلب",
    "الاسم",
    "الهاتف",
    "المحافظة",
    "المدينة",
    "العنوان",
    "المنتجات",
    "المجموع",
    "الشحن",
    "الإجمالي",
    "طريقة الدفع",
    "الحالة",
    "التاريخ",
  ];
  const esc = (v: string | number | undefined | null) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;

  const rows = orders.map((o) =>
    [
      o.orderNumber,
      o.customer.name,
      o.customer.phone,
      o.customer.governorate,
      o.customer.city,
      o.customer.address,
      o.items.map((i) => `${i.nameAr} × ${i.quantity}`).join(" | "),
      o.subtotal,
      o.shippingFee,
      o.total,
      PAYMENT_LABELS[o.paymentMethod],
      ORDER_STATUS_LABELS[o.status],
      formatOrderDateTime(o._creationTime),
    ]
      .map(esc)
      .join(","),
  );

  const csv = `\uFEFF${[header.map(esc).join(","), ...rows].join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  Invoice printing (self-contained printable window)                 */
/* ------------------------------------------------------------------ */

export function printInvoice(order: Order) {
  const w = window.open("", "_blank", "width=860,height=720");
  if (!w) return;

  const itemsRows = order.items
    .map(
      (i) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #eee;text-align:start">
          <div style="font-weight:700;color:#1c1917">${i.nameAr}</div>
          ${i.nameEn ? `<div style="font-size:11px;color:#999">${i.nameEn}</div>` : ""}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #eee;text-align:center;white-space:nowrap">${i.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #eee;text-align:end;white-space:nowrap">${formatIQD(i.price)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #eee;text-align:end;white-space:nowrap;font-weight:700">${formatIQD(i.price * i.quantity)}</td>
      </tr>`,
    )
    .join("");

  w.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8" />
<title>فاتورة ${order.orderNumber} — تل بغداد</title>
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
  thead th { background:#faf7f7; color:#57534e; font-size:11px; padding:8px 12px; border-bottom:2px solid #f0ecec; }
  .totals td { padding:6px 0; }
  .grand { font-size:18px; font-weight:900; color:#C62828; border-top:2px dashed #e5e0e0; }
  .info { display:grid; grid-template-columns:1fr 1fr; gap:16px; font-size:13px; }
  .info .box { background:#faf9f8; border:1px solid #f0ecec; border-radius:12px; padding:14px 16px; }
  .info .box b { display:block; margin-bottom:6px; color:#C62828; font-size:12px; }
  .info p { margin:3px 0; color:#44403c; }
  .foot { text-align:center; font-size:11px; color:#a8a29e; padding: 16px 32px 24px; }
  .stamp { display:inline-block; margin-top:12px; border:2px solid #C62828; color:#C62828; border-radius:8px; padding:6px 18px; font-weight:900; letter-spacing:2px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">تل بغداد للتقنيات الحديثة</div>
        <div class="sub">فاتورة طلب — ${formatOrderDateTime(order._creationTime)}</div>
      </div>
      <div class="num">${order.orderNumber}</div>
    </div>
    <div class="body">
      <div class="info">
        <div class="box">
          <b>بيانات العميل</b>
          <p><strong>${order.customer.name}</strong></p>
          <p>${order.customer.phone}${order.customer.altPhone ? ` — ${order.customer.altPhone}` : ""}</p>
          <p>${order.customer.governorate} — ${order.customer.city}</p>
          <p>${order.customer.address}${order.customer.landmark ? ` (${order.customer.landmark})` : ""}</p>
        </div>
        <div class="box">
          <b>التوصيل والدفع</b>
          <p>التوصيل: ${deliveryLabel(order.deliveryMethod)} — ${order.estimatedDelivery}</p>
          <p>الدفع: ${PAYMENT_LABELS[order.paymentMethod]}</p>
          <p>الحالة: ${ORDER_STATUS_LABELS[order.status]}</p>
        </div>
      </div>

      <h4>المنتجات</h4>
      <table>
        <thead>
          <tr>
            <th style="text-align:start">المنتج</th>
            <th>الكمية</th>
            <th>سعر الوحدة</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>${itemsRows}</tbody>
      </table>

      <h4>الإجمالي</h4>
      <table class="totals">
        <tbody>
          <tr><td>المجموع الفرعي</td><td style="text-align:end">${formatIQD(order.subtotal)}</td></tr>
          ${order.discount > 0 ? `<tr><td>الخصم</td><td style="text-align:end;color:#16a34a">- ${formatIQD(order.discount)}</td></tr>` : ""}
          <tr><td>رسوم التوصيل</td><td style="text-align:end">${formatIQD(order.shippingFee)}</td></tr>
          <tr class="grand"><td>الإجمالي المستحق</td><td style="text-align:end">${formatIQD(order.total)}</td></tr>
        </tbody>
      </table>

      <div style="text-align:center">
        <span class="stamp">${ORDER_STATUS_LABELS[order.status]}</span>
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

/** WhatsApp link to a customer (support, never the checkout flow). */
export function waCustomerLink(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  const intl = digits.startsWith("0")
    ? `964${digits.slice(1)}`
    : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

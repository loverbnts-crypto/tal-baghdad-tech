import type { Doc } from "@/convex/_generated/dataModel";
import type { CustomerTier } from "@/convex/schema";
import {
  formatIQD,
  formatOrderDate,
  formatOrderDateTime,
  ORDER_STATUS_LABELS,
  PAYMENT_LABELS,
} from "./orders-utils";

export type Customer = Doc<"customers">;
export type Order = Doc<"orders">;

/* ------------------------------------------------------------------ */
/*  Customer tiers                                                     */
/* ------------------------------------------------------------------ */

export const CUSTOMER_TIERS: {
  value: CustomerTier;
  label: string;
  badge: string;
  dot: string;
  hint: string;
}[] = [
  {
    value: "new",
    label: "عميل جديد",
    badge: "bg-sky-600/10 text-sky-700 ring-1 ring-sky-600/25",
    dot: "bg-sky-600",
    hint: "أول طلب له",
  },
  {
    value: "returning",
    label: "عميل عائد",
    badge: "bg-gold/15 text-gold-deep ring-1 ring-gold/30",
    dot: "bg-gold",
    hint: "طلبان أو أكثر",
  },
  {
    value: "vip",
    label: "عميل VIP",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
    hint: "إنفاق مرتفع أو طلبات مكتملة كثيرة",
  },
];

export const CUSTOMER_TIER_LABELS: Record<CustomerTier, string> =
  Object.fromEntries(CUSTOMER_TIERS.map((t) => [t.value, t.label])) as Record<
    CustomerTier,
    string
  >;

export function customerTierMeta(tier: CustomerTier) {
  return (
    CUSTOMER_TIERS.find((t) => t.value === tier) ?? CUSTOMER_TIERS[0]
  );
}

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

/** Sequential, human-friendly customer id, e.g. C-1001. */
export function customerId(c: Pick<Customer, "customerNumber">): string {
  return `C-${c.customerNumber}`;
}

export function formatCustomerId(raw: string | number): string {
  return `C-${raw}`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? "؟").toUpperCase();
}

/** Average order value from delivered orders (delivered spend ÷ delivered count). */
export function averageOrderValue(c: Pick<Customer, "totalSpent" | "completedOrders">): number {
  return c.completedOrders > 0
    ? Math.round(c.totalSpent / c.completedOrders)
    : 0;
}

/* ------------------------------------------------------------------ */
/*  CSV export (Excel-compatible)                                      */
/* ------------------------------------------------------------------ */

export function exportCustomersCsv(customers: Customer[]) {
  const header = [
    "رقم العميل",
    "الاسم",
    "الهاتف",
    "هاتف بديل",
    "المحافظة",
    "المدينة",
    "العنوان",
    "أقرب معلم",
    "عدد الطلبات",
    "الطلبات المكتملة",
    "إجمالي الإنفاق (المسلّم فقط)",
    "أول طلب",
    "آخر طلب",
    "الحالة",
    "ملاحظات",
  ];
  const esc = (v: string | number | undefined | null) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;

  const rows = customers.map((c) =>
    [
      customerId(c),
      c.name,
      c.phone,
      c.altPhone ?? "",
      c.governorate ?? "",
      c.city ?? "",
      c.address ?? "",
      c.landmark ?? "",
      c.orderCount,
      c.completedOrders,
      c.totalSpent,
      formatOrderDate(c.firstOrderDate),
      formatOrderDate(c.lastOrderDate),
      CUSTOMER_TIER_LABELS[c.tier],
      c.notes ?? "",
    ]
      .map(esc)
      .join(","),
  );

  const csv = `\uFEFF${[header.map(esc).join(","), ...rows].join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  Printable customer profile                                         */
/* ------------------------------------------------------------------ */

export function printCustomerProfile(customer: Customer, orders: Order[]) {
  const w = window.open("", "_blank", "width=860,height=720");
  if (!w) return;

  const avg = averageOrderValue(customer);

  const historyRows = orders
    .map(
      (o) => `
      <tr>
        <td style="padding:9px 12px;border-bottom:1px solid #eee;text-align:start;font-weight:700;color:#C62828">${o.orderNumber}</td>
        <td style="padding:9px 12px;border-bottom:1px solid #eee;text-align:center">${formatOrderDate(o._creationTime)}</td>
        <td style="padding:9px 12px;border-bottom:1px solid #eee;text-align:center">${ORDER_STATUS_LABELS[o.status]}</td>
        <td style="padding:9px 12px;border-bottom:1px solid #eee;text-align:center">${PAYMENT_LABELS[o.paymentMethod]}</td>
        <td style="padding:9px 12px;border-bottom:1px solid #eee;text-align:end;font-weight:700">${formatIQD(o.total)}</td>
      </tr>`,
    )
    .join("");

  w.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8" />
<title>ملف العميل ${customerId(customer)} — تل بغداد</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Cairo","Segoe UI",Tahoma,sans-serif; color:#1c1917; margin:0; padding:32px; background:#f5f5f4; }
  .sheet { max-width: 760px; margin: 0 auto; background:#fff; border-radius:16px; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,.08); }
  .head { background: linear-gradient(135deg,#C62828,#e53935); color:#fff; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; }
  .head .brand { font-size:20px; font-weight:900; }
  .head .sub { font-size:12px; opacity:.85; }
  .cid { background: rgba(255,255,255,.15); border:1px dashed rgba(255,255,255,.5); border-radius:10px; padding:8px 16px; font-weight:800; }
  .body { padding: 24px 32px; }
  .tier { display:inline-block; margin-top:8px; background:#fff; color:#C62828; border:1px solid #C62828; border-radius:999px; padding:4px 16px; font-size:12px; font-weight:800; }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-top:16px; }
  .stat { background:#faf9f8; border:1px solid #f0ecec; border-radius:12px; padding:12px 14px; text-align:center; }
  .stat b { display:block; font-size:16px; font-weight:900; color:#C62828; }
  .stat span { font-size:11px; color:#78716c; }
  .info { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:20px; }
  .info .box { background:#faf9f8; border:1px solid #f0ecec; border-radius:12px; padding:14px 16px; font-size:13px; }
  .info .box b { display:block; margin-bottom:6px; color:#C62828; font-size:12px; }
  .info p { margin:3px 0; color:#44403c; }
  h4 { margin: 22px 0 8px; font-size:13px; color:#C62828; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  thead th { background:#faf7f7; color:#57534e; font-size:11px; padding:8px 12px; border-bottom:2px solid #f0ecec; }
  .foot { text-align:center; font-size:11px; color:#a8a29e; padding: 16px 32px 24px; }
  .notes { background:#fff8e1; border:1px dashed #d4af37; border-radius:12px; padding:14px 16px; font-size:13px; color:#57534e; white-space:pre-wrap; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">تل بغداد للتقنيات الحديثة</div>
        <div class="sub">ملف العميل — ${formatOrderDateTime(Date.now())}</div>
      </div>
      <div class="cid">${customerId(customer)}</div>
    </div>
    <div class="body">
      <h4 style="margin-top:0">${customer.name}</h4>
      <span class="tier">${CUSTOMER_TIER_LABELS[customer.tier]}</span>

      <div class="grid">
        <div class="stat"><b>${customer.orderCount}</b><span>عدد الطلبات</span></div>
        <div class="stat"><b>${formatIQD(customer.totalSpent)}</b><span>إجمالي الإنفاق (مسلّم)</span></div>
        <div class="stat"><b>${formatIQD(avg)}</b><span>متوسط قيمة الطلب</span></div>
        <div class="stat"><b>${customer.completedOrders}</b><span>طلبات مكتملة</span></div>
      </div>

      <div class="info">
        <div class="box">
          <b>بيانات التواصل</b>
          <p><strong>${customer.name}</strong></p>
          <p>${customer.phone}${customer.altPhone ? ` — ${customer.altPhone}` : ""}</p>
          <p>${customer.governorate ?? "—"}${customer.city ? ` — ${customer.city}` : ""}</p>
          <p>${customer.address ?? "—"}${customer.landmark ? ` (${customer.landmark})` : ""}</p>
        </div>
        <div class="box">
          <b>النشاط</b>
          <p>أول طلب: ${formatOrderDate(customer.firstOrderDate)}</p>
          <p>آخر طلب: ${formatOrderDate(customer.lastOrderDate)}</p>
        </div>
      </div>

      <h4>سجل الطلبات (${orders.length})</h4>
      <table>
        <thead>
          <tr>
            <th style="text-align:start">رقم الطلب</th>
            <th>التاريخ</th>
            <th>الحالة</th>
            <th>الدفع</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          ${historyRows || `<tr><td colspan="5" style="padding:16px;text-align:center;color:#a8a29e">لا توجد طلبات</td></tr>`}
        </tbody>
      </table>

      ${customer.notes ? `<h4>ملاحظات خاصة</h4><div class="notes">${customer.notes.replace(/</g, "&lt;")}</div>` : ""}
    </div>
    <div class="foot">شكراً لثقتكم — تل بغداد للتقنيات الحديثة · كربلاء · 07736317779</div>
  </div>
</body>
</html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 350);
}

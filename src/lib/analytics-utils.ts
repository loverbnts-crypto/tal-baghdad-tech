import type { Doc } from "@/convex/_generated/dataModel";
import type { CustomerTier, OrderStatus } from "@/convex/schema";
import { CUSTOMER_TIER_LABELS } from "./customers-utils";
import { formatIQD, ORDER_STATUS_LABELS } from "./orders-utils";

/* ------------------------------------------------------------------ */
/*  Shared types (mirror src/convex/analytics.ts returns)              */
/* ------------------------------------------------------------------ */

export interface OverviewStats {
  totalRevenue: number;
  deliveredRevenue: number;
  todayRevenue: number;
  monthRevenue: number;
  totalOrders: number;
  newOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
}

export interface DaySalesPoint {
  date: string;
  revenue: number;
  orders: number;
  delivered: number;
}

export interface SalesSeries {
  days: number;
  series: DaySalesPoint[];
  totals: { revenue: number; orders: number; delivered: number };
}

export interface ProductRank {
  productId: string;
  nameAr: string;
  nameEn?: string;
  image?: string;
  price: number;
  stockQuantity: number;
  qtySold: number;
  revenue: number;
}

export interface TopProducts {
  best: ProductRank[];
  least: ProductRank[];
  outOfStock: ProductRank[];
  lowStock: ProductRank[];
}

export interface TopSpender {
  customerNumber: number;
  name: string;
  phone: string;
  governorate?: string;
  tier: CustomerTier;
  orderCount: number;
  totalSpent: number;
  lastOrderDate: number;
}

export interface CustomerAnalytics {
  total: number;
  byTier: Record<CustomerTier, number>;
  totalSpent: number;
  topSpenders: TopSpender[];
}

export interface OrderAnalytics {
  byStatus: Record<OrderStatus, number>;
  byGovernorate: { name: string; count: number }[];
  averageOrderValue: number;
  deliverySuccessRate: number;
  cancellationRate: number;
  deliveredRevenue: number;
}

export interface ActivityData {
  orders: Doc<"orders">[];
  customers: Doc<"customers">[];
  products: Doc<"products">[];
  inquiries: Doc<"inquiries">[];
}

/** Everything the Excel / PDF export needs, in one snapshot. */
export interface AnalyticsSnapshot {
  overview: OverviewStats;
  sales: SalesSeries;
  topProducts: TopProducts;
  customers: CustomerAnalytics;
  orders: OrderAnalytics;
}

/* ------------------------------------------------------------------ */
/*  Sales chart options                                                */
/* ------------------------------------------------------------------ */

export const SALES_RANGES: { label: string; days: number }[] = [
  { label: "7 أيام", days: 7 },
  { label: "30 يوم", days: 30 },
  { label: "90 يوم", days: 90 },
  { label: "12 شهر", days: 365 },
  { label: "كل الوقت", days: 730 },
];

export type Granularity = "day" | "week" | "month" | "year";

export const GRANULARITIES: { value: Granularity; label: string }[] = [
  { value: "day", label: "يومي" },
  { value: "week", label: "أسبوعي" },
  { value: "month", label: "شهري" },
  { value: "year", label: "سنوي" },
];

export const STATUS_CHART_COLORS: Record<OrderStatus, string> = {
  new: "#C62828",
  confirmed: "#0284c7",
  preparing: "#7c3aed",
  shipped: "#d4af37",
  delivered: "#059669",
  cancelled: "#a8a29e",
};

export const GOV_BAR_COLORS = [
  "#C62828",
  "#d4af37",
  "#e57373",
  "#f3d37a",
  "#9a3412",
  "#b45309",
  "#ef4444",
  "#f59e0b",
  "#c2410c",
  "#fbbf24",
];

/* ------------------------------------------------------------------ */
/*  Bucketing — daily series → weekly / monthly / yearly               */
/* ------------------------------------------------------------------ */

export interface BucketedPoint {
  label: string;
  revenue: number;
  orders: number;
  delivered: number;
}

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export function bucketSales(
  series: DaySalesPoint[],
  granularity: Granularity,
): BucketedPoint[] {
  if (granularity === "day") {
    return series.map((p) => ({
      label: new Date(`${p.date}T00:00:00`).toLocaleDateString("ar-IQ", {
        day: "numeric",
        month: "short",
      }),
      revenue: p.revenue,
      orders: p.orders,
      delivered: p.delivered,
    }));
  }

  const groups = new Map<string, BucketedPoint>();
  for (const p of series) {
    const d = new Date(`${p.date}T00:00:00`);
    let gkey: string;
    let label: string;
    if (granularity === "week") {
      // Monday-based week.
      const monday = new Date(d);
      monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      gkey = localKey(monday);
      label = `${monday.toLocaleDateString("ar-IQ", {
        day: "numeric",
        month: "short",
      })} – ${sunday.toLocaleDateString("ar-IQ", {
        day: "numeric",
        month: "short",
      })}`;
    } else if (granularity === "month") {
      gkey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      label = d.toLocaleDateString("ar-IQ", { month: "long", year: "numeric" });
    } else {
      gkey = String(d.getFullYear());
      label = String(d.getFullYear());
    }
    const g = groups.get(gkey) ?? {
      label,
      revenue: 0,
      orders: 0,
      delivered: 0,
    };
    g.revenue += p.revenue;
    g.orders += p.orders;
    g.delivered += p.delivered;
    groups.set(gkey, g);
  }
  return [...groups.values()];
}

/** Compact IQD for chart axis ticks (e.g. 1.2M). */
export function compactIQD(value: number): string {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/* ------------------------------------------------------------------ */
/*  Time helpers                                                       */
/* ------------------------------------------------------------------ */

export function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "الآن";
  if (mins < 60) return `منذ ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `منذ ${days} يوم`;
  return new Date(ts).toLocaleDateString("ar-IQ", {
    day: "numeric",
    month: "short",
  });
}

/* ------------------------------------------------------------------ */
/*  Excel export (CSV with BOM — opens in Excel with Arabic intact)    */
/* ------------------------------------------------------------------ */

export function exportAnalyticsCsv(snapshot: AnalyticsSnapshot) {
  const esc = (v: string | number | undefined | null) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;
  const section = (title: string, rows: (string | number)[][]) =>
    [
      esc(title),
      ...rows.map((r) => r.map(esc).join(",")),
      "",
    ].join("\r\n");

  const { overview, sales, orders, customers, topProducts } = snapshot;

  const summary: (string | number)[][] = [
    ["إجمالي الإيرادات", overview.totalRevenue],
    ["إيرادات اليوم", overview.todayRevenue],
    ["إيرادات هذا الشهر", overview.monthRevenue],
    ["إيرادات مسلّمة", overview.deliveredRevenue],
    ["إجمالي الطلبات", overview.totalOrders],
    ["طلبات جديدة", overview.newOrders],
    ["طلبات مكتملة", overview.completedOrders],
    ["طلبات ملغاة", overview.cancelledOrders],
    ["إجمالي العملاء", overview.totalCustomers],
    ["إجمالي المنتجات", overview.totalProducts],
    ["منتجات بمخزون منخفض", overview.lowStockProducts],
    ["منتجات نفدت الكمية", overview.outOfStockProducts],
    ["متوسط قيمة الطلب", orders.averageOrderValue],
    ["معدل نجاح التسليم %", orders.deliverySuccessRate],
    ["معدل الإلغاء %", orders.cancellationRate],
  ];

  const salesRows: (string | number)[][] = sales.series.map((p) => [
    p.date,
    p.revenue,
    p.orders,
    p.delivered,
  ]);

  const statusRows: (string | number)[][] = (
    Object.keys(orders.byStatus) as OrderStatus[]
  ).map((s) => [ORDER_STATUS_LABELS[s], orders.byStatus[s]]);

  const govRows: (string | number)[][] = orders.byGovernorate.map((g) => [
    g.name,
    g.count,
  ]);

  const bestRows: (string | number)[][] = topProducts.best.map((p) => [
    p.nameAr,
    p.qtySold,
    p.revenue,
    p.stockQuantity,
  ]);

  const tierRows: (string | number)[][] = (
    Object.keys(customers.byTier) as CustomerTier[]
  ).map((t) => [CUSTOMER_TIER_LABELS[t], customers.byTier[t]]);

  const csv =
    `\uFEFF` +
    [
      section("ملخص الأداء", summary),
      section("المبيعات (التاريخ | الإيرادات | الطلبات | المسلّم)", salesRows),
      section("الطلبات حسب الحالة", statusRows),
      section("الطلبات حسب المحافظة", govRows),
      section("أفضل المنتجات مبيعاً", bestRows),
      section("العملاء حسب الشريحة", tierRows),
    ].join("\r\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `analytics-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  PDF / print report                                                 */
/* ------------------------------------------------------------------ */

export function printAnalyticsReport(snapshot: AnalyticsSnapshot) {
  const w = window.open("", "_blank", "width=980,height=760");
  if (!w) return;

  const { overview, sales, orders, customers, topProducts } = snapshot;

  const statusRows = (Object.keys(orders.byStatus) as OrderStatus[])
    .map(
      (s) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:start">${ORDER_STATUS_LABELS[s]}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:center;font-weight:700">${orders.byStatus[s]}</td>
      </tr>`,
    )
    .join("");

  const govRows = orders.byGovernorate
    .map(
      (g) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:start">${g.name}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:center;font-weight:700">${g.count}</td>
      </tr>`,
    )
    .join("");

  const bestRows = topProducts.best
    .map(
      (p, i) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:center;font-weight:900;color:#C62828">${i + 1}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:start;font-weight:700">${p.nameAr}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:center">${p.qtySold}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #f0ecec;text-align:end">${formatIQD(p.revenue)}</td>
      </tr>`,
    )
    .join("");

  const salesTotal = sales.totals;

  const stat = (label: string, value: string, accent = false) => `
    <div style="background:${accent ? "#fff8e6" : "#faf9f8"};border:1px solid #f0ecec;border-radius:12px;padding:14px;text-align:center">
      <b style="display:block;font-size:17px;font-weight:900;color:${accent ? "#d4af37" : "#C62828"}">${value}</b>
      <span style="font-size:11px;color:#78716c">${label}</span>
    </div>`;

  w.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8" />
<title>تقرير الأداء — تل بغداد</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Cairo","Segoe UI",Tahoma,sans-serif; color:#1c1917; margin:0; padding:32px; background:#f5f5f4; }
  .sheet { max-width: 860px; margin: 0 auto; background:#fff; border-radius:16px; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,.08); }
  .head { background: linear-gradient(135deg,#C62828,#e53935); color:#fff; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; }
  .head .brand { font-size:20px; font-weight:900; }
  .head .sub { font-size:12px; opacity:.85; }
  .date { background: rgba(255,255,255,.15); border:1px dashed rgba(255,255,255,.5); border-radius:10px; padding:8px 16px; font-weight:800; font-size:13px; }
  .body { padding: 24px 32px; }
  h4 { margin: 22px 0 8px; font-size:13px; color:#C62828; }
  .grid { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  thead th { background:#faf7f7; color:#57534e; font-size:11px; padding:8px 12px; border-bottom:2px solid #f0ecec; }
  .note { font-size:11px; color:#a8a29e; margin-top:4px; }
  .foot { text-align:center; font-size:11px; color:#a8a29e; padding: 16px 32px 24px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">تل بغداد للتقنيات الحديثة</div>
        <div class="sub">تقرير الأداء والتحليلات</div>
      </div>
      <div class="date">${new Date().toLocaleDateString("ar-IQ", { day: "numeric", month: "long", year: "numeric" })}</div>
    </div>
    <div class="body">
      <h4 style="margin-top:0">نظرة عامة</h4>
      <div class="grid">
        ${stat("إجمالي الإيرادات", formatIQD(overview.totalRevenue), true)}
        ${stat("إيرادات اليوم", formatIQD(overview.todayRevenue))}
        ${stat("إيرادات هذا الشهر", formatIQD(overview.monthRevenue))}
        ${stat("إجمالي الطلبات", String(overview.totalOrders), true)}
        ${stat("طلبات جديدة", String(overview.newOrders))}
        ${stat("طلبات مكتملة", String(overview.completedOrders))}
        ${stat("طلبات ملغاة", String(overview.cancelledOrders))}
        ${stat("إجمالي العملاء", String(overview.totalCustomers))}
        ${stat("المنتجات", String(overview.totalProducts))}
      </div>

      <h4>المبيعات (آخر ${sales.days} يوم)</h4>
      <table>
        <thead><tr><th style="text-align:start">الفترة</th><th>الإيرادات</th><th>الطلبات</th><th>المسلّم</th></tr></thead>
        <tbody>
          <tr><td style="padding:8px 12px;font-weight:800">الإجمالي</td><td style="padding:8px 12px;text-align:center;font-weight:800;color:#C62828">${formatIQD(salesTotal.revenue)}</td><td style="padding:8px 12px;text-align:center;font-weight:800">${salesTotal.orders}</td><td style="padding:8px 12px;text-align:center">${salesTotal.delivered}</td></tr>
        </tbody>
      </table>

      <h4>مؤشرات الطلبات</h4>
      <div class="grid">
        ${stat("متوسط قيمة الطلب", formatIQD(orders.averageOrderValue), true)}
        ${stat("معدل نجاح التسليم", `${orders.deliverySuccessRate}%`)}
        ${stat("معدل الإلغاء", `${orders.cancellationRate}%`)}
      </div>

      <h4>الطلبات حسب الحالة</h4>
      <table><thead><tr><th style="text-align:start">الحالة</th><th>العدد</th></tr></thead><tbody>${statusRows || '<tr><td colspan="2" style="padding:12px;text-align:center;color:#a8a29e">لا توجد طلبات</td></tr>'}</tbody></table>

      <h4>الطلبات حسب المحافظة</h4>
      <table><thead><tr><th style="text-align:start">المحافظة</th><th>العدد</th></tr></thead><tbody>${govRows || '<tr><td colspan="2" style="padding:12px;text-align:center;color:#a8a29e">لا توجد بيانات</td></tr>'}</tbody></table>

      <h4>أفضل المنتجات مبيعاً</h4>
      <table>
        <thead><tr><th>#</th><th style="text-align:start">المنتج</th><th>الكمية المباعة</th><th>الإيرادات</th></tr></thead>
        <tbody>${bestRows || '<tr><td colspan="4" style="padding:12px;text-align:center;color:#a8a29e">لا توجد مبيعات بعد</td></tr>'}</tbody>
      </table>

      <div class="note">ملاحظة: الإيرادات تُحسب من كل الطلبات غير الملغاة. تقرير أُنشئ تلقائياً من قاعدة البيانات.</div>
    </div>
    <div class="foot">تل بغداد للتقنيات الحديثة · كربلاء · 07736317779</div>
  </div>
</body>
</html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}

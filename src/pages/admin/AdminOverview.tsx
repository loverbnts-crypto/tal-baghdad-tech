import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/convex/_generated/api";
import { hasSectionAccess, type AdminSection } from "@/convex/roles";
import { useAuth } from "@/hooks/use-auth";
import type {
  AnalyticsSnapshot,
  Granularity,
  OverviewStats,
} from "@/lib/analytics-utils";
import {
  exportAnalyticsCsv,
  printAnalyticsReport,
} from "@/lib/analytics-utils";
import { formatIQD } from "@/lib/orders-utils";
import CustomerBreakdown from "@/components/admin/CustomerBreakdown";
import OrderCharts from "@/components/admin/OrderCharts";
import ProductRanks from "@/components/admin/ProductRanks";
import RecentActivity from "@/components/admin/RecentActivity";
import SalesChart from "@/components/admin/SalesChart";
import { useQuery } from "convex/react";
import {
  AlertTriangle,
  Banknote,
  Boxes,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  MessageSquareText,
  Package,
  PackagePlus,
  Printer,
  ShoppingCart,
  Sparkles,
  Users,
  Wallet,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Stat cards (all values computed server-side from Convex)           */
/* ------------------------------------------------------------------ */

const STAT_CARDS: {
  key: string;
  label: string;
  icon: LucideIcon;
  accent: string;
  value: (o: OverviewStats) => string;
  hint: (o: OverviewStats) => string;
}[] = [
  {
    key: "revenue",
    label: "إجمالي الإيرادات",
    icon: Banknote,
    accent: "bg-brand/10 text-brand",
    value: (o) => formatIQD(o.totalRevenue),
    hint: () => "كل الطلبات غير الملغاة",
  },
  {
    key: "today",
    label: "إيرادات اليوم",
    icon: Wallet,
    accent: "bg-gold/15 text-gold-deep",
    value: (o) => formatIQD(o.todayRevenue),
    hint: () => "طلبات أُنشئت اليوم",
  },
  {
    key: "month",
    label: "إيرادات الشهر",
    icon: CalendarDays,
    accent: "bg-brand/10 text-brand",
    value: (o) => formatIQD(o.monthRevenue),
    hint: () => "من أول الشهر حتى اليوم",
  },
  {
    key: "orders",
    label: "إجمالي الطلبات",
    icon: ShoppingCart,
    accent: "bg-sky-600/10 text-sky-700",
    value: (o) => String(o.totalOrders),
    hint: (o) => `${o.completedOrders} مسلّم · ${o.cancelledOrders} ملغي`,
  },
  {
    key: "new",
    label: "طلبات جديدة",
    icon: Sparkles,
    accent: "bg-brand/10 text-brand",
    value: (o) => String(o.newOrders),
    hint: () => "بانتظار المعالجة",
  },
  {
    key: "completed",
    label: "طلبات مكتملة",
    icon: CheckCircle2,
    accent: "bg-emerald-600/10 text-emerald-700",
    value: (o) => String(o.completedOrders),
    hint: () => "تم تسليمها للعميل",
  },
  {
    key: "cancelled",
    label: "طلبات ملغاة",
    icon: XCircle,
    accent: "bg-ink/8 text-ink/60",
    value: (o) => String(o.cancelledOrders),
    hint: () => "أُلغيت بعد الطلب",
  },
  {
    key: "customers",
    label: "إجمالي العملاء",
    icon: Users,
    accent: "bg-gold/15 text-gold-deep",
    value: (o) => String(o.totalCustomers),
    hint: () => "ملف واحد لكل رقم هاتف",
  },
  {
    key: "products",
    label: "إجمالي المنتجات",
    icon: Package,
    accent: "bg-brand/10 text-brand",
    value: (o) => String(o.totalProducts),
    hint: (o) => `${o.outOfStockProducts} نفدت الكمية`,
  },
  {
    key: "lowstock",
    label: "مخزون منخفض",
    icon: AlertTriangle,
    accent: "bg-amber-600/10 text-amber-700",
    value: (o) => String(o.lowStockProducts),
    hint: () => "تحت حد الطلب الافتراضي",
  },
];

/* ------------------------------------------------------------------ */
/*  Quick actions                                                      */
/* ------------------------------------------------------------------ */

const QUICK_ACTIONS: {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
  section: AdminSection;
}[] = [
  {
    to: "/admin/products",
    label: "إضافة منتج",
    description: "أضف منتجاً جديداً إلى المتجر",
    icon: PackagePlus,
    section: "products",
  },
  {
    to: "/admin/orders",
    label: "عرض الطلبات",
    description: "متابعة الطلبات وتغيير الحالات",
    icon: ShoppingCart,
    section: "orders",
  },
  {
    to: "/admin/customers",
    label: "عرض العملاء",
    description: "ملفات العملاء والإنفاق والشرائح",
    icon: Users,
    section: "customers",
  },
  {
    to: "/admin/inquiries",
    label: "عرض الرسائل",
    description: "صندوق الوارد للاستفسارات",
    icon: MessageSquareText,
    section: "inquiries",
  },
];

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function AdminOverview() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const [granularity, setGranularity] = useState<Granularity>("day");

  const overview = useQuery(api.analytics.overview);
  const sales = useQuery(api.analytics.sales, { days });
  const topProducts = useQuery(api.analytics.topProducts);
  const customersData = useQuery(api.analytics.customersAnalytics);
  const ordersData = useQuery(api.analytics.ordersAnalytics);
  const activity = useQuery(api.analytics.activity);

  const today = new Intl.DateTimeFormat("ar-IQ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const snapshot = useMemo<AnalyticsSnapshot | null>(() => {
    if (
      !overview ||
      !sales ||
      !topProducts ||
      !customersData ||
      !ordersData
    ) {
      return null;
    }
    return {
      overview,
      sales,
      topProducts,
      customers: customersData,
      orders: ordersData,
    };
  }, [overview, sales, topProducts, customersData, ordersData]);

  const handleExportExcel = () => {
    if (!snapshot) return;
    exportAnalyticsCsv(snapshot);
    toast.success("تم تصدير التقرير — يفتح في Excel");
  };

  const handleExportPdf = () => {
    if (!snapshot) return;
    printAnalyticsReport(snapshot);
    toast.success("جارٍ تحضير التقرير للطباعة…");
  };

  if (overview === undefined) {
    return (
      <div className="flex items-center justify-center py-28">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-brand" />
          جارٍ تحميل لوحة التحكم…
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl border border-ink/5 bg-white p-6 shadow-soft sm:p-8">
        <div className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-brand/8 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 size-48 rounded-full bg-gold/12 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {today}
            </p>
            <h2 className="font-display mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              مرحباً بعودتك، {user?.name ?? "المشرف"} 👋
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              هذه هي لوحة تحليلات المتجر — كل الأرقام والمخططات تُحسب مباشرة من
              قاعدة البيانات لحظياً.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-bold text-gold-deep">
                <Sparkles className="size-3.5" />
                بيانات مباشرة من Convex — تتحدث تلقائياً
              </span>
              {overview.lowStockProducts > 0 && (
                <span className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-4 py-1.5 text-xs font-bold text-brand">
                  <AlertTriangle className="size-3.5" />
                  {overview.lowStockProducts} منتج بمخزون منخفض
                </span>
              )}
            </div>
          </div>

          {/* Export actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!snapshot}
              onClick={handleExportExcel}
              className="gap-2 rounded-full border-ink/10 bg-white text-ink shadow-soft hover:border-brand/30 hover:text-brand"
            >
              <FileSpreadsheet className="size-4 text-emerald-600" />
              تصدير Excel
            </Button>
            <Button
              type="button"
              disabled={!snapshot}
              onClick={handleExportPdf}
              className="gap-2 rounded-full bg-brand-grad px-6 text-sm font-bold text-white shadow-brand hover:brightness-105"
            >
              <Printer className="size-4" />
              تقرير PDF
            </Button>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <Download className="size-5 text-brand" />
          <h3 className="font-display text-lg font-extrabold text-ink">
            نظرة عامة
          </h3>
          <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
            {STAT_CARDS.length} مؤشر
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {STAT_CARDS.map((stat, i) => (
            <motion.div
              key={stat.key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, duration: 0.3 }}
            >
              <Card className="group h-full rounded-2xl border-ink/5 bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand/20">
                <CardContent className="flex h-full flex-col gap-3 p-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex size-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${stat.accent}`}
                    >
                      <stat.icon className="size-5" />
                    </span>
                    <Badge className="rounded-full bg-brand-grad text-[9px] font-bold text-white">
                      مباشر
                    </Badge>
                  </div>
                  <div className="mt-auto">
                    <p className="font-display truncate text-lg font-extrabold text-ink sm:text-xl">
                      {stat.value(overview)}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-ink/70">
                      {stat.label}
                    </p>
                    <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
                      {stat.hint(overview)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Sales chart */}
      <SalesChart
        series={sales}
        days={days}
        onDaysChange={setDays}
        granularity={granularity}
        onGranularityChange={setGranularity}
      />

      {/* Products + order analytics */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ProductRanks data={topProducts} />
        </div>
        <OrderCharts data={ordersData} />
      </div>

      {/* Customers + recent activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <CustomerBreakdown data={customersData} />
        <div className="xl:col-span-2">
          <RecentActivity data={activity} />
        </div>
      </div>

      {/* Quick actions */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <Boxes className="size-5 text-brand" />
          <h3 className="font-display text-lg font-extrabold text-ink">
            إجراءات سريعة
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTIONS.filter((quick) =>
            hasSectionAccess(user?.role, quick.section),
          ).map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="group rounded-2xl border border-ink/5 bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand/25 hover:shadow-brand-gold"
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-brand/10 text-brand transition-all duration-300 group-hover:bg-brand-grad group-hover:text-white group-hover:shadow-brand">
                <action.icon className="size-5" />
              </span>
              <p className="font-display mt-4 text-base font-extrabold text-ink">
                {action.label}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {action.description}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

import { Card, CardContent } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  GOV_BAR_COLORS,
  STATUS_CHART_COLORS,
  type OrderAnalytics,
} from "@/lib/analytics-utils";
import { formatIQD, ORDER_STATUS_LABELS } from "@/lib/orders-utils";
import type { OrderStatus } from "@/convex/schema";
import {
  CircleCheckBig,
  CircleX,
  Loader2,
  PieChart as PieChartIcon,
  ReceiptText,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";

const statusConfig = (Object.keys(
  STATUS_CHART_COLORS,
) as OrderStatus[]).reduce<ChartConfig>((acc, s) => {
  acc[s] = { label: ORDER_STATUS_LABELS[s], color: STATUS_CHART_COLORS[s] };
  return acc;
}, {});

const govConfig = {
  count: { label: "الطلبات", color: "#C62828" },
} satisfies ChartConfig;

function KpiChip({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-ink/5 bg-mist/60 px-4 py-3">
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${accent}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-bold text-muted-foreground">
          {label}
        </p>
        <p className="font-display truncate text-sm font-extrabold text-ink">
          {value}
        </p>
      </div>
    </div>
  );
}

export default function OrderCharts({
  data,
}: {
  data: OrderAnalytics | undefined;
}) {
  if (data === undefined) {
    return (
      <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
        <CardContent className="flex h-72 items-center justify-center p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-brand" />
            جارٍ تحميل تحليلات الطلبات…
          </div>
        </CardContent>
      </Card>
    );
  }

  const donutData = (Object.keys(data.byStatus) as OrderStatus[])
    .filter((s) => data.byStatus[s] > 0)
    .map((s) => ({ status: s, count: data.byStatus[s] }));

  const govData = data.byGovernorate.slice(0, 8);
  const hasAny = data.byStatus.delivered + data.byStatus.new + data.byStatus.confirmed + data.byStatus.preparing + data.byStatus.shipped + data.byStatus.cancelled > 0;

  return (
    <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand ring-1 ring-brand/20">
            <PieChartIcon className="size-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-ink">
              تحليلات الطلبات
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              الحالات، المحافظات ومؤشرات الأداء
            </p>
          </div>
        </div>

        {/* KPI chips */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <KpiChip
            icon={<Wallet className="size-4" />}
            label="متوسط قيمة الطلب"
            value={formatIQD(data.averageOrderValue)}
            accent="bg-brand/10 text-brand"
          />
          <KpiChip
            icon={<CircleCheckBig className="size-4" />}
            label="معدل نجاح التسليم"
            value={`${data.deliverySuccessRate}%`}
            accent="bg-emerald-600/10 text-emerald-700"
          />
          <KpiChip
            icon={<CircleX className="size-4" />}
            label="معدل الإلغاء"
            value={`${data.cancellationRate}%`}
            accent="bg-ink/8 text-ink/60"
          />
          <KpiChip
            icon={<ReceiptText className="size-4" />}
            label="إيرادات مسلّمة"
            value={formatIQD(data.deliveredRevenue)}
            accent="bg-gold/15 text-gold-deep"
          />
        </div>

        {/* Status donut */}
        <p className="mt-6 text-xs font-bold text-ink/70">
          الطلبات حسب الحالة
        </p>
        {!hasAny ? (
          <div className="flex h-40 items-center justify-center text-xs text-muted-foreground">
            لا توجد طلبات بعد — ستظهر البيانات فور وصول أول طلب
          </div>
        ) : (
          <ChartContainer config={statusConfig} className="mx-auto mt-2 max-h-60 w-full max-w-60">
            <PieChart>
              <Pie
                data={donutData}
                dataKey="count"
                nameKey="status"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={2}
                strokeWidth={2}
              >
                {donutData.map((d) => (
                  <Cell
                    key={d.status}
                    fill={STATUS_CHART_COLORS[d.status as OrderStatus]}
                    stroke="transparent"
                  />
                ))}
              </Pie>
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend
                content={<ChartLegendContent nameKey="status" className="flex-wrap" />}
              />
            </PieChart>
          </ChartContainer>
        )}

        {/* Governorate bars */}
        <p className="mt-6 text-xs font-bold text-ink/70">
          الطلبات حسب المحافظة
        </p>
        {govData.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
            لا توجد بيانات محافظات بعد
          </div>
        ) : (
          <ChartContainer config={govConfig} className="mt-2 h-56 w-full">
            <BarChart
              data={govData}
              layout="vertical"
              margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
            >
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="name"
                width={86}
                tickLine={false}
                axisLine={false}
                tickMargin={6}
                fontSize={11}
              />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={14}>
                {govData.map((_, i) => (
                  <Cell
                    key={i}
                    fill={GOV_BAR_COLORS[i % GOV_BAR_COLORS.length]}
                  />
                ))}
              </Bar>
              <ChartTooltip
                cursor={{ fill: "rgba(198,40,40,0.05)" }}
                content={<ChartTooltipContent indicator="line" />}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

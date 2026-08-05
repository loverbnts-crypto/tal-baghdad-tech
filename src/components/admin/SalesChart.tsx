import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Empty, EmptyContent, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import {
  bucketSales,
  compactIQD,
  GRANULARITIES,
  SALES_RANGES,
  type Granularity,
  type SalesSeries,
} from "@/lib/analytics-utils";
import { formatIQD } from "@/lib/orders-utils";
import { Loader2, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

const chartConfig = {
  revenue: { label: "الإيرادات", color: "#C62828" },
  orders: { label: "الطلبات", color: "#d4af37" },
} satisfies ChartConfig;

interface SalesChartProps {
  series: SalesSeries | undefined;
  days: number;
  onDaysChange: (days: number) => void;
  granularity: Granularity;
  onGranularityChange: (granularity: Granularity) => void;
}

export default function SalesChart({
  series,
  days,
  onDaysChange,
  granularity,
  onGranularityChange,
}: SalesChartProps) {
  const loading = series === undefined;
  const bucketed = series ? bucketSales(series.series, granularity) : [];
  const totals = bucketed.reduce(
    (acc, p) => ({
      revenue: acc.revenue + p.revenue,
      orders: acc.orders + p.orders,
    }),
    { revenue: 0, orders: 0 },
  );
  const hasData = series !== undefined && series.totals.orders > 0;

  return (
    <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
      <CardContent className="p-5 sm:p-6">
        {/* Header + controls */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
              <TrendingUp className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-ink">
                تحليلات المبيعات
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                الإيرادات (أحمر) مقابل عدد الطلبات (ذهبي)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border border-ink/10 bg-mist p-1">
              {SALES_RANGES.map((r) => (
                <button
                  key={r.days}
                  type="button"
                  onClick={() => onDaysChange(r.days)}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition-all duration-200",
                    days === r.days
                      ? "bg-brand-grad text-white shadow-brand"
                      : "text-ink/55 hover:bg-white hover:text-brand",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 rounded-full border border-ink/10 bg-mist p-1">
              {GRANULARITIES.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => onGranularityChange(g.value)}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition-all duration-200",
                    granularity === g.value
                      ? "bg-ink text-white"
                      : "text-ink/55 hover:bg-white hover:text-ink",
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary chips */}
        {hasData && (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-xl border border-ink/5 bg-mist/60 px-4 py-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <Wallet className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-muted-foreground">
                  إيرادات الفترة
                </p>
                <p className="font-display text-sm font-extrabold text-ink">
                  {formatIQD(totals.revenue)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-ink/5 bg-mist/60 px-4 py-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-gold/15 text-gold-deep">
                <ShoppingBag className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-muted-foreground">
                  طلبات الفترة
                </p>
                <p className="font-display text-sm font-extrabold text-ink">
                  {totals.orders.toLocaleString("en-US")} طلب
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-ink/5 bg-mist/60 px-4 py-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700">
                <TrendingUp className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-muted-foreground">
                  متوسط الطلب اليومي
                </p>
                <p className="font-display text-sm font-extrabold text-ink">
                  {formatIQD(series && series.days > 0 ? totals.revenue / series.days : 0)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Chart / loading / empty */}
        <div className="mt-5">
          {loading ? (
            <div className="flex h-72 items-center justify-center">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-5 animate-spin text-brand" />
                جارٍ تحميل بيانات المبيعات…
              </div>
            </div>
          ) : !hasData ? (
            <Empty className="h-72 rounded-2xl">
              <EmptyContent>
                <EmptyMedia variant="icon">
                  <TrendingUp className="text-muted-foreground" />
                </EmptyMedia>
                <EmptyTitle>لا توجد مبيعات بعد</EmptyTitle>
                <p className="text-xs text-muted-foreground">
                  ستظهر هنا مخططات الإيرادات والطلبات فور ورود أول طلب من المتجر.
                </p>
              </EmptyContent>
            </Empty>
          ) : (
            <ChartContainer config={chartConfig} className="h-72 w-full">
              <AreaChart
                data={bucketed}
                margin={{ top: 8, right: 4, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C62828" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#C62828" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="fillOrders" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d4af37" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#d4af37" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 3"
                  stroke="rgba(28,25,23,0.08)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  minTickGap={28}
                  fontSize={11}
                />
                <YAxis
                  yAxisId="revenue"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={11}
                  width={54}
                  tickFormatter={(v: number) => compactIQD(v)}
                />
                <YAxis
                  yAxisId="orders"
                  orientation="left"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={11}
                  width={30}
                  allowDecimals={false}
                />
                <Area
                  yAxisId="revenue"
                  dataKey="revenue"
                  type="monotone"
                  stroke="#C62828"
                  strokeWidth={2.5}
                  fill="url(#fillRevenue)"
                />
                <Area
                  yAxisId="orders"
                  dataKey="orders"
                  type="monotone"
                  stroke="#d4af37"
                  strokeWidth={2}
                  fill="url(#fillOrders)"
                />
                <ChartTooltip
                  cursor={{ stroke: "#C62828", strokeWidth: 1, strokeDasharray: "4 4" }}
                  content={({ active, payload, label }) => (
                    <ChartTooltipContent
                      active={active}
                      payload={payload}
                      label={label}
                      formatter={(value, name) => (
                        <span className="flex w-full items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {name === "revenue" ? "الإيرادات" : "الطلبات"}
                          </span>
                          <span className="font-bold tabular-nums text-ink">
                            {name === "revenue"
                              ? formatIQD(Number(value))
                              : String(value)}
                          </span>
                        </span>
                      )}
                    />
                  )}
                />
              </AreaChart>
            </ChartContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

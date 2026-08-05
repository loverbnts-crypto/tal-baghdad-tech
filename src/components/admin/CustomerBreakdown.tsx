import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { CustomerAnalytics } from "@/lib/analytics-utils";
import { CUSTOMER_TIERS, customerTierMeta, initialsOf } from "@/lib/customers-utils";
import { formatIQD, formatOrderDate } from "@/lib/orders-utils";
import type { CustomerTier } from "@/convex/schema";
import { Crown, Loader2, UserRound, Users } from "lucide-react";

const TIER_ICONS: Record<CustomerTier, React.ReactNode> = {
  new: <UserRound className="size-4" />,
  returning: <Users className="size-4" />,
  vip: <Crown className="size-4" />,
};

export default function CustomerBreakdown({
  data,
}: {
  data: CustomerAnalytics | undefined;
}) {
  if (data === undefined) {
    return (
      <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
        <CardContent className="flex h-72 items-center justify-center p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-brand" />
            جارٍ تحميل تحليلات العملاء…
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-gold-deep ring-1 ring-gold/30">
            <Users className="size-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-ink">
              تحليلات العملاء
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {data.total} عميل · إجمالي إنفاق مسلّم{" "}
              <span className="font-bold text-gold-deep">
                {formatIQD(data.totalSpent)}
              </span>
            </p>
          </div>
        </div>

        {/* Tier cards */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          {CUSTOMER_TIERS.map((tier) => {
            const count = data.byTier[tier.value] ?? 0;
            const pct = data.total > 0 ? Math.round((count / data.total) * 100) : 0;
            return (
              <div
                key={tier.value}
                className={`rounded-xl border border-ink/5 ${tier.badge} bg-opacity-40 p-3 text-center`}
              >
                <span className="mx-auto flex size-8 items-center justify-center rounded-lg bg-white/70 ring-1 ring-ink/5">
                  {TIER_ICONS[tier.value]}
                </span>
                <p className="font-display mt-2 text-lg font-black text-ink">
                  {count}
                </p>
                <p className="text-[11px] font-bold text-ink/70">
                  {tier.label}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {pct}% من العملاء
                </p>
              </div>
            );
          })}
        </div>

        {/* Top spenders */}
        <p className="mt-6 text-xs font-bold text-ink/70">
          الأعلى إنفاقاً
        </p>
        {data.topSpenders.length === 0 ? (
          <div className="flex h-24 items-center justify-center text-xs text-muted-foreground">
            لا يوجد عملاء بعد
          </div>
        ) : (
          <div className="mt-2 divide-y divide-ink/5">
            {data.topSpenders.map((c) => {
              const meta = customerTierMeta(c.tier);
              return (
                <div
                  key={c.customerNumber}
                  className="flex items-center gap-3 px-1 py-2.5"
                >
                  <span className="font-display flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-grad text-xs font-black text-white shadow-brand">
                    {initialsOf(c.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {c.name}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {c.governorate ?? "—"} · آخر طلب{" "}
                      {formatOrderDate(c.lastOrderDate)}
                    </p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p className="text-xs font-black text-brand">
                      {formatIQD(c.totalSpent)}
                    </p>
                    <Badge
                      className={`mt-1 rounded-full px-2 py-0 text-[9px] font-bold ${meta.badge}`}
                    >
                      {meta.label}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

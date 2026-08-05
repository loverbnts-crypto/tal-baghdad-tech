import { Card, CardContent } from "@/components/ui/card";
import type { ActivityData } from "@/lib/analytics-utils";
import { timeAgo } from "@/lib/analytics-utils";
import { customerId } from "@/lib/customers-utils";
import { formatIQD, orderStatusMeta } from "@/lib/orders-utils";
import {
  Activity,
  Loader2,
  MessageSquareText,
  Package,
  ShoppingCart,
  Users,
  type LucideIcon,
} from "lucide-react";

function FeedColumn({
  title,
  icon: Icon,
  accent,
  empty,
  children,
}: {
  title: string;
  icon: LucideIcon;
  accent: string;
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-ink/5 bg-mist/40 p-3">
      <div className="mb-2 flex items-center gap-2">
        <span
          className={`flex size-7 items-center justify-center rounded-lg ${accent}`}
        >
          <Icon className="size-3.5" />
        </span>
        <p className="text-xs font-extrabold text-ink">{title}</p>
      </div>
      <div className="flex min-h-24 flex-col gap-1">
        {children ?? (
          <p className="py-6 text-center text-[11px] text-muted-foreground">
            {empty}
          </p>
        )}
      </div>
    </div>
  );
}

function Row({
  title,
  subtitle,
  meta,
  metaAccent,
}: {
  title: string;
  subtitle: string;
  meta?: string;
  metaAccent?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-white">
      <div className="min-w-0">
        <p className="truncate text-xs font-extrabold text-ink">{title}</p>
        <p className="truncate text-[10px] text-muted-foreground">{subtitle}</p>
      </div>
      {meta && (
        <span
          className={`shrink-0 text-[10px] font-black ${metaAccent ?? "text-brand"}`}
        >
          {meta}
        </span>
      )}
    </div>
  );
}

export default function RecentActivity({
  data,
}: {
  data: ActivityData | undefined;
}) {
  if (data === undefined) {
    return (
      <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
        <CardContent className="flex h-40 items-center justify-center p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-brand" />
            جارٍ تحميل النشاط الأخير…
          </div>
        </CardContent>
      </Card>
    );
  }

  const ordersFeed = data.orders.length
    ? data.orders.map((o) => (
        <Row
          key={o._id}
          title={o.orderNumber}
          subtitle={`${o.customer.name} · ${timeAgo(o._creationTime)}`}
          meta={formatIQD(o.total)}
          metaAccent={orderStatusMeta(o.status).badge}
        />
      ))
    : null;

  const customersFeed = data.customers.length
    ? data.customers.map((c) => (
        <Row
          key={c._id}
          title={c.name}
          subtitle={`${customerId(c)} · ${timeAgo(c.lastOrderDate)}`}
          meta={`${c.orderCount} طلب`}
          metaAccent="text-gold-deep"
        />
      ))
    : null;

  const productsFeed = data.products.length
    ? data.products.map((p) => (
        <Row
          key={p._id}
          title={p.nameAr}
          subtitle={p.brand ?? "منتج جديد"}
          meta={timeAgo(p._creationTime)}
          metaAccent="text-muted-foreground"
        />
      ))
    : null;

  const inquiriesFeed = data.inquiries.length
    ? data.inquiries.map((i) => (
        <Row
          key={i._id}
          title={i.subject}
          subtitle={`${i.name} · ${timeAgo(i._creationTime)}`}
          meta={timeAgo(i._creationTime)}
          metaAccent="text-muted-foreground"
        />
      ))
    : null;

  return (
    <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ink/5 text-ink ring-1 ring-ink/10">
            <Activity className="size-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-ink">
              النشاط الأخير
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              أحدث الطلبات والعملاء والمنتجات والرسائل
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FeedColumn
            title="الطلبات"
            icon={ShoppingCart}
            accent="bg-brand/10 text-brand"
            empty="لا توجد طلبات بعد"
          >
            {ordersFeed}
          </FeedColumn>
          <FeedColumn
            title="العملاء"
            icon={Users}
            accent="bg-gold/15 text-gold-deep"
            empty="لا يوجد عملاء بعد"
          >
            {customersFeed}
          </FeedColumn>
          <FeedColumn
            title="منتجات جديدة"
            icon={Package}
            accent="bg-sky-600/10 text-sky-700"
            empty="لا توجد منتجات بعد"
          >
            {productsFeed}
          </FeedColumn>
          <FeedColumn
            title="الرسائل"
            icon={MessageSquareText}
            accent="bg-violet-600/10 text-violet-700"
            empty="لا توجد رسائل بعد"
          >
            {inquiriesFeed}
          </FeedColumn>
        </div>
      </CardContent>
    </Card>
  );
}

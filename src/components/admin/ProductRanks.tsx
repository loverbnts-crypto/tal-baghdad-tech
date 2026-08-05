import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ProductRank, TopProducts } from "@/lib/analytics-utils";
import { formatIQD } from "@/lib/orders-utils";
import { Loader2, PackageX, Trophy } from "lucide-react";

function RankRow({
  rank,
  index,
  kind,
}: {
  rank: ProductRank;
  index: number;
  kind: "sales" | "stock";
}) {
  const isTop = index < 3;
  return (
    <div className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-mist/50">
      <span
        className={
          isTop
            ? "font-display flex size-8 shrink-0 items-center justify-center rounded-full bg-gold-grad text-sm font-black text-white shadow-gold"
            : "font-display flex size-8 shrink-0 items-center justify-center rounded-full bg-mist text-sm font-black text-ink/60"
        }
      >
        {kind === "sales" ? index + 1 : rank.stockQuantity}
      </span>
      <img
        src={rank.image || "/logo.png"}
        alt={rank.nameAr}
        className="size-11 shrink-0 rounded-xl border border-ink/8 bg-white object-contain p-1"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-extrabold text-ink">
          {rank.nameAr}
        </p>
        <p className="truncate text-[11px] text-muted-foreground">
          {kind === "sales"
            ? `${rank.qtySold} قطعة · ${formatIQD(rank.revenue)}`
            : `السعر: ${formatIQD(rank.price)} · المباع: ${rank.qtySold} قطعة`}
        </p>
      </div>
      {kind === "sales" ? (
        <span className="shrink-0 text-xs font-black text-brand">
          {formatIQD(rank.revenue)}
        </span>
      ) : (
        <span
          className={
            rank.stockQuantity <= 0
              ? "shrink-0 rounded-full bg-ink/8 px-2.5 py-1 text-[10px] font-bold text-ink/60"
              : "shrink-0 rounded-full bg-gold/12 px-2.5 py-1 text-[10px] font-bold text-gold-deep"
          }
        >
          {rank.stockQuantity <= 0 ? "نفدت الكمية" : "كمية منخفضة"}
        </span>
      )}
    </div>
  );
}

function List({
  items,
  kind,
  empty,
}: {
  items: ProductRank[];
  kind: "sales" | "stock";
  empty: string;
}) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <PackageX className="size-8 text-muted-foreground/40" />
        <p className="text-xs font-semibold text-muted-foreground">{empty}</p>
      </div>
    );
  }
  return (
    <div className="divide-y divide-ink/5">
      {items.map((rank, i) => (
        <RankRow key={rank.productId} rank={rank} index={i} kind={kind} />
      ))}
    </div>
  );
}

export default function ProductRanks({
  data,
}: {
  data: TopProducts | undefined;
}) {
  if (data === undefined) {
    return (
      <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
        <CardContent className="flex h-72 items-center justify-center p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-brand" />
            جارٍ تحميل المنتجات…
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
            <Trophy className="size-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-ink">
              المنتجات
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              الأكثر مبيعاً، المخزون والتنبيهات
            </p>
          </div>
        </div>

        <Tabs defaultValue="best" className="mt-5">
          <TabsList className="flex w-full flex-wrap justify-start gap-1 rounded-xl bg-mist p-1">
            <TabsTrigger
              value="best"
              className="flex-1 rounded-lg text-xs data-[state=active]:shadow-brand-gold"
            >
              الأكثر مبيعاً
            </TabsTrigger>
            <TabsTrigger
              value="least"
              className="flex-1 rounded-lg text-xs data-[state=active]:shadow-brand-gold"
            >
              الأقل مبيعاً
            </TabsTrigger>
            <TabsTrigger
              value="out"
              className="flex-1 rounded-lg text-xs data-[state=active]:shadow-brand-gold"
            >
              نفدت الكمية
            </TabsTrigger>
            <TabsTrigger
              value="low"
              className="flex-1 rounded-lg text-xs data-[state=active]:shadow-brand-gold"
            >
              مخزون منخفض
            </TabsTrigger>
          </TabsList>

          <TabsContent value="best" className="mt-2">
            <List
              items={data.best}
              kind="sales"
              empty="لا توجد مبيعات بعد — ضع أول طلب لترى الأكثر مبيعاً"
            />
          </TabsContent>
          <TabsContent value="least" className="mt-2">
            <List
              items={data.least}
              kind="sales"
              empty="جميع المنتجات المباعة لديها أداء متساوٍ"
            />
          </TabsContent>
          <TabsContent value="out" className="mt-2">
            <List
              items={data.outOfStock}
              kind="stock"
              empty="ممتاز — لا توجد منتجات نفدت الكمية"
            />
          </TabsContent>
          <TabsContent value="low" className="mt-2">
            <List
              items={data.lowStock}
              kind="stock"
              empty="ممتاز — لا توجد منتجات بمخزون منخفض"
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

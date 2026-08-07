import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FadeUp } from "@/components/store/Section";
import { useCart } from "@/lib/cart";
import { formatIQD, type StoreProduct } from "@/lib/store-data";
import {
  productBrand,
  productMatchesRule,
  sortForRule,
  type SectionRule,
  type StoreSectionConfig,
} from "@/lib/store-sections";
import {
  PLACEHOLDER_IMAGE,
  storeStockStatus,
  toStoreProduct,
} from "@/lib/storefront";
import { cn } from "@/lib/utils";
import { useWishlist } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import {
  ArrowLeft,
  Battery,
  Camera,
  Check,
  Cpu,
  Eye,
  HardDrive,
  Heart,
  MemoryStick,
  Monitor,
  Scale,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  ProductsSection — the ONE homepage product area.                  */
/*                                                                     */
/*  Structure (matches the approved reference layout):                 */
/*    1. centered "المنتجات" heading with thin gold divider lines      */
/*    2. dynamic brand circles (derived from the DB — new brands       */
/*       appear automatically, brands without products never show)     */
/*    3. one compact responsive product grid                           */
/*                                                                     */
/*  Everything is data-driven from `api.products.publicList` — no       */
/*  hardcoded products, brands, prices or badges. By default the       */
/*  section shows EVERY uploaded product (phones, laptops, accessories,*/
/*  anything) via the match-all rule, with a dedicated fixed compare   */
/*  dock and a quick-view modal on the eye button.                     */
/* ------------------------------------------------------------------ */

/** Tiny keyword → icon map for the four spec lines (icons only, the
 *  spec text itself is always the real DB value). */
function specIcon(spec: string): LucideIcon {
  const s = spec.toLowerCase();
  if (/ram|ذاكرة/.test(s)) return MemoryStick;
  if (/gb|tb|تخزين|مساحة|سعة/.test(s)) return HardDrive;
  if (/شاشة|انش|inch|display|oled|amoled/.test(s)) return Monitor;
  if (/كاميرا|camera|ميجا|ميغا|\bmp\b/.test(s)) return Camera;
  if (/بطارية|battery|mah|شحن/.test(s)) return Battery;
  if (/معالج|processor|سناب|snapdragon|core|هيليو|dimensity/.test(s)) return Cpu;
  return Sparkles;
}

/** Badge from DB metadata only — never invented, never random.
 *  toStoreProduct() maps: discount → "خصم X%", featured → "مميز". */
function productBadge(
  p: StoreProduct,
): { label: string; className: string } | null {
  if (p.badge === "مميز") {
    return { label: "مميز", className: "bg-gold-grad text-white shadow-gold" };
  }
  if (p.badge?.startsWith("خصم")) {
    return { label: p.badge, className: "bg-brand text-white shadow-brand" };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  Compact product card (section-local, matches the reference)        */
/* ------------------------------------------------------------------ */

function ProductsCard({
  product,
  isComparing,
  onToggleCompare,
  onQuickView,
}: {
  product: StoreProduct;
  isComparing: boolean;
  onToggleCompare?: (p: StoreProduct) => void;
  onQuickView?: (p: StoreProduct) => void;
}) {
  const { addToCart, openCart } = useCart();
  const { isInWishlist, toggle: toggleWishlist } = useWishlist();
  const navigate = useNavigate();
  const status = storeStockStatus(product);
  const outOfStock = status === "out_of_stock";
  const badge = productBadge(product);
  const isUsed = product.condition && product.condition !== "جديد";
  const liked = isInWishlist(product.id);
  const specs = product.specs.slice(0, 4);

  const openDetails = useCallback(
    () => navigate(`/product/${product.id}`),
    [navigate, product.id],
  );

  const handleAdd = (e: MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    addToCart(product);
    toast.success("تمت الإضافة إلى السلة", {
      description: product.name,
      action: { label: "عرض السلة", onClick: openCart },
    });
  };

  const handleCompare = (e: MouseEvent) => {
    e.stopPropagation();
    onToggleCompare?.(product);
  };

  const handleHeart = (e: MouseEvent) => {
    e.stopPropagation();
    toggleWishlist(product);
  };

  return (
    <div
      onClick={openDetails}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-ink/8 bg-white shadow-soft transition-all duration-300 ease-out hover:-translate-y-1 hover:border-gold/40 hover:shadow-lift"
    >
      {/* Consistent 4:5 image area — object-contain, never stretched */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-gradient-to-br from-[#faf7f7] to-white">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.src !== PLACEHOLDER_IMAGE) img.src = PLACEHOLDER_IMAGE;
          }}
          className="h-full w-full object-contain p-2.5 transition-transform duration-500 group-hover:scale-[1.04]"
        />

        {/* DB-driven badge (top-left) — only when the data has one */}
        {badge && (
          <span
            className={cn(
              "absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black shadow-soft",
              badge.className,
            )}
          >
            {badge.label}
          </span>
        )}

        {/* Wishlist heart (top-right) — existing account feature */}
        <button
          type="button"
          onClick={handleHeart}
          aria-label={liked ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
          aria-pressed={liked}
          className={cn(
            "absolute top-2 right-2 z-20 flex size-8 items-center justify-center rounded-full border shadow-soft backdrop-blur transition-all hover:scale-110 active:scale-90",
            liked
              ? "border-brand/40 bg-brand/15 text-brand"
              : "border-white/70 bg-white/85 text-ink/60 hover:text-brand",
          )}
        >
          <Heart className={cn("size-3.5", liked && "fill-brand")} />
        </button>

        {/* Savings chip (DB oldPrice only) */}
        {product.oldPrice && product.oldPrice > product.price && (
          <span className="absolute bottom-2 left-2 z-10 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white shadow-brand">
            وفّر {formatIQD(product.oldPrice - product.price)}
          </span>
        )}

        {/* Used-condition chip (DB condition only) */}
        {isUsed && (
          <span className="absolute right-2 bottom-2 z-10 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-bold text-white shadow-soft backdrop-blur">
            {product.condition}
          </span>
        )}

        {outOfStock && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
            <span className="rounded-full bg-brand px-3 py-1 text-[11px] font-bold text-white shadow-brand">
              نفذت الكمية
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-3">
        <p className="truncate text-[10px] font-bold tracking-wide text-gold-deep">
          {product.brand || product.category}
        </p>

        {/* Name — single line with truncation (reference layout) */}
        <h3
          title={product.name}
          className="font-display mt-0.5 truncate text-[13px] font-bold text-ink transition-colors group-hover:text-brand-deep"
        >
          {product.name}
        </h3>

        {/* Top 4 specs — real DB values with small icons */}
        {specs.length > 0 && (
          <ul className="mt-1.5 space-y-1">
            {specs.map((spec, i) => {
              const Icon = specIcon(spec);
              return (
                <li
                  key={i}
                  className="flex items-center gap-1.5 text-[11px] leading-tight text-ink/60"
                >
                  <Icon className="size-3 shrink-0 text-gold" strokeWidth={2.2} />
                  <span className="truncate">{spec}</span>
                </li>
              );
            })}
          </ul>
        )}

        {/* Price — current prominent, old struck through */}
        <div className="mt-auto flex flex-wrap items-end gap-x-1.5 gap-y-0.5 pt-2.5">
          <span className="font-display text-base font-black tracking-tight text-brand sm:text-lg">
            {formatIQD(product.price)}
          </span>
          {product.oldPrice && product.oldPrice > product.price && (
            <span className="mb-0.5 text-[11px] text-ink/35 line-through">
              {formatIQD(product.oldPrice)}
            </span>
          )}
        </div>

        {/* Actions: add to cart / compare / quick view */}
        <div className="mt-2.5 flex gap-1.5">
          <button
            type="button"
            onClick={handleAdd}
            disabled={outOfStock}
            aria-label="أضف إلى السلة"
            className={cn(
              "flex h-8 flex-1 items-center justify-center gap-1 rounded-full text-[11px] font-bold transition-all active:scale-95",
              outOfStock
                ? "bg-ink/10 text-ink/40"
                : "btn-shine bg-brand text-white shadow-brand hover:-translate-y-0.5 hover:bg-brand-deep",
            )}
          >
            <ShoppingCart className="size-3.5" />
            {outOfStock ? "غير متوفر" : "أضف للسلة"}
          </button>
          {onToggleCompare && (
            <button
              type="button"
              onClick={handleCompare}
              aria-label={isComparing ? "إزالة من المقارنة" : "أضف إلى المقارنة"}
              aria-pressed={isComparing}
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full border transition-all hover:scale-105 active:scale-90",
                isComparing
                  ? "border-gold/50 bg-gold/15 text-gold-deep"
                  : "border-ink/10 bg-white text-ink/60 hover:border-gold/50 hover:text-gold-deep",
              )}
            >
              <Scale className="size-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView?.(product);
            }}
            aria-label="عرض سريع للمنتج"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/60 transition-all hover:scale-105 hover:border-brand/40 hover:text-brand active:scale-90"
          >
            <Eye className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductsCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-ink/5 bg-white shadow-soft">
      <div className="aspect-[4/5] w-full bg-gradient-to-br from-[#f6f2f2] to-[#fafafa]" />
      <div className="space-y-2.5 p-3">
        <div className="h-3 w-12 rounded-full bg-ink/8" />
        <div className="h-4 w-4/5 rounded-full bg-ink/8" />
        <div className="h-3 w-full rounded-full bg-ink/5" />
        <div className="h-3 w-3/4 rounded-full bg-ink/5" />
        <div className="h-6 w-1/3 rounded-full bg-brand/10" />
        <div className="flex gap-1.5 pt-1">
          <div className="h-8 flex-1 rounded-full bg-ink/5" />
          <div className="size-8 rounded-full bg-ink/5" />
          <div className="size-8 rounded-full bg-ink/5" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Quick view modal — the eye button opens real device details        */
/* ------------------------------------------------------------------ */

function QuickViewDialog({
  product,
  onClose,
}: {
  product: StoreProduct | null;
  onClose: () => void;
}) {
  const { addToCart, openCart } = useCart();
  const { isInWishlist, toggle: toggleWishlist } = useWishlist();
  const navigate = useNavigate();
  if (!product) return null;

  const status = storeStockStatus(product);
  const outOfStock = status === "out_of_stock";
  const badge = productBadge(product);
  const liked = isInWishlist(product.id);
  const isUsed = product.condition && product.condition !== "جديد";

  return (
    <Dialog open={!!product} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl p-0 sm:p-0">
        <div className="grid gap-0 sm:grid-cols-[1fr_1.1fr]">
          {/* Image side */}
          <div className="relative flex items-center justify-center overflow-hidden rounded-t-2xl bg-gradient-to-br from-[#faf7f7] to-white sm:rounded-l-none sm:rounded-r-2xl">
            <img
              src={product.image}
              alt={product.name}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== PLACEHOLDER_IMAGE) img.src = PLACEHOLDER_IMAGE;
              }}
              className="aspect-square w-full object-contain p-6"
            />
            {badge && (
              <span
                className={cn(
                  "absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-black shadow-soft",
                  badge.className,
                )}
              >
                {badge.label}
              </span>
            )}
            {outOfStock && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
                <span className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-white shadow-brand">
                  نفذت الكمية
                </span>
              </div>
            )}
          </div>

          {/* Details side */}
          <div className="flex flex-col p-6 sm:p-8">
            <DialogHeader className="text-start">
              <p className="text-[11px] font-bold tracking-wide text-gold-deep">
                {product.brand || product.category}
              </p>
              <DialogTitle className="font-display text-xl font-extrabold leading-snug text-ink sm:text-2xl">
                {product.name}
              </DialogTitle>
            </DialogHeader>

            {/* Category + condition chips */}
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-brand/10 px-3 py-1 text-[11px] font-bold text-brand-deep">
                {product.category}
              </span>
              {isUsed && (
                <span className="rounded-full bg-ink/85 px-3 py-1 text-[11px] font-bold text-white">
                  {product.condition}
                </span>
              )}
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-bold",
                  status === "out_of_stock"
                    ? "bg-brand/10 text-brand"
                    : status === "low_stock"
                      ? "bg-gold/15 text-gold-deep"
                      : "bg-emerald-600/10 text-emerald-700",
                )}
              >
                {status === "out_of_stock"
                  ? "نفذت الكمية"
                  : status === "low_stock"
                    ? `كمية محدودة — تبقى ${product.stockQuantity}`
                    : "متوفر في المخزون"}
              </span>
            </div>

            {/* Price */}
            <div className="mt-5 flex flex-wrap items-end gap-x-2.5 gap-y-1">
              <span className="font-display text-3xl font-black tracking-tight text-brand">
                {formatIQD(product.price)}
              </span>
              {product.oldPrice && product.oldPrice > product.price && (
                <span className="mb-1 text-sm text-ink/35 line-through">
                  {formatIQD(product.oldPrice)}
                </span>
              )}
            </div>

            {/* Key specs — real DB values */}
            {product.specs.length > 0 && (
              <ul className="mt-5 space-y-2">
                {product.specs.slice(0, 6).map((spec, i) => {
                  const Icon = specIcon(spec);
                  return (
                    <li
                      key={i}
                      className="flex items-center gap-2 text-sm text-ink/70"
                    >
                      <Icon className="size-4 shrink-0 text-gold" strokeWidth={2.1} />
                      <span>{spec}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {product.description && (
              <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-ink/55">
                {product.description}
              </p>
            )}

            {/* Actions */}
            <div className="mt-auto pt-6">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (outOfStock) return;
                    addToCart(product);
                    toast.success("تمت الإضافة إلى السلة", {
                      description: product.name,
                      action: { label: "عرض السلة", onClick: openCart },
                    });
                  }}
                  disabled={outOfStock}
                  className={cn(
                    "btn-shine flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-bold transition-all active:scale-95",
                    outOfStock
                      ? "bg-ink/10 text-ink/40"
                      : "bg-brand text-white shadow-brand hover:-translate-y-0.5 hover:bg-brand-deep",
                  )}
                >
                  <ShoppingCart className="size-4" />
                  {outOfStock ? "غير متوفر" : "أضف للسلة"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product)}
                  aria-label={liked ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
                  aria-pressed={liked}
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-all hover:scale-105 active:scale-90",
                    liked
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-ink/15 text-ink/60 hover:border-brand/50 hover:text-brand",
                  )}
                >
                  <Heart className={cn("size-4.5", liked && "fill-brand")} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/product/${product.id}`);
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink/15 py-3 text-sm font-bold text-ink/70 transition-all hover:border-gold hover:text-gold-deep active:scale-[0.98]"
              >
                عرض التفاصيل الكاملة
                <ArrowLeft className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Compare tray + modal (section-local, existing feature)             */
/* ------------------------------------------------------------------ */

function CompareDialog({
  open,
  onOpenChange,
  products,
  onRemove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: StoreProduct[];
  onRemove: (p: StoreProduct) => void;
}) {
  const rows: Array<{ label: string; render: (p: StoreProduct) => ReactNode }> = [
    {
      label: "المنتج",
      render: (p) => (
        <span className="font-display text-sm font-bold text-ink">{p.name}</span>
      ),
    },
    { label: "العلامة", render: (p) => p.brand || p.category },
    { label: "الحالة", render: (p) => p.condition || "جديد" },
    {
      label: "السعر",
      render: (p) => (
        <span className="font-display font-black text-brand">
          {formatIQD(p.price)}
        </span>
      ),
    },
    {
      label: "السعر القديم",
      render: (p) =>
        p.oldPrice ? (
          <span className="text-ink/40 line-through">{formatIQD(p.oldPrice)}</span>
        ) : (
          "—"
        ),
    },
    {
      label: "المواصفات",
      render: (p) =>
        p.specs.length > 0 ? (
          <ul className="space-y-1">
            {p.specs.slice(0, 5).map((s, i) => (
              <li
                key={i}
                className="flex items-center gap-1.5 text-xs leading-tight text-ink/70"
              >
                <span className="size-1 shrink-0 rounded-full bg-gold" />
                <span className="line-clamp-2">{s}</span>
              </li>
            ))}
          </ul>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2 text-ink">
            <Scale className="size-5 text-gold" />
            مقارنة المنتجات
          </DialogTitle>
        </DialogHeader>
        <div className="max-h-[70vh] overflow-auto">
          {products.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink/55">
              لا توجد منتجات للمقارنة بعد — اختر منتجين أو أكثر من قسم المنتجات.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="w-28 border-b border-ink/8 p-2 text-start align-top text-xs font-bold text-ink/55">
                      المنتج
                    </th>
                    {products.map((p) => (
                      <th key={p.id} className="border-b border-ink/8 p-2 align-top">
                        <div className="relative mx-auto w-24 overflow-hidden rounded-xl border border-ink/8 bg-white shadow-soft">
                          <img
                            src={p.image}
                            alt={p.name}
                            loading="lazy"
                            className="aspect-square w-full object-contain p-1"
                          />
                          <button
                            type="button"
                            onClick={() => onRemove(p)}
                            aria-label="إزالة من المقارنة"
                            className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-white/90 text-ink/60 shadow-soft transition-colors hover:text-brand"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <td className="border-b border-ink/5 p-2 align-top text-xs font-bold text-ink/55">
                        {row.label}
                      </td>
                      {products.map((p) => (
                        <td
                          key={p.id}
                          className="border-b border-ink/5 p-2 align-top text-xs text-ink/80"
                        >
                          {row.render(p)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  The section                                                        */
/* ------------------------------------------------------------------ */

export default function ProductsSection({
  config,
  rule,
  defaultTitle,
  defaultSubtitle,
  preferredBrands = [],
  emptyIcon: EmptyIcon = Smartphone,
  tone = "white",
}: {
  config: StoreSectionConfig;
  rule: SectionRule;
  /** Fallback title when the admin hasn't set an override. */
  defaultTitle?: string;
  defaultSubtitle?: string;
  /** Optional ordering hint for chips (never filters brands out). */
  preferredBrands?: string[];
  /** Icon shown in the "no products" empty state. */
  emptyIcon?: LucideIcon;
  tone?: "white" | "mist";
}) {
  const data = useQuery(api.products.publicList);
  const docs = useMemo(() => (data?.products ?? []) as Doc<"products">[], [data]);
  const [activeBrand, setActiveBrand] = useState<string | null>(null);
  const [compare, setCompare] = useState<StoreProduct[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [quickView, setQuickView] = useState<StoreProduct | null>(null);

  /** Section products. For the match-all rule (homepage «المنتجات») this is
   *  EVERY uploaded product — no category filter, no admin picks, no cap. */
  const matched = useMemo(() => {
    if (rule.matchAll) return docs;
    const byRule = docs.filter((p) => productMatchesRule(rule, p));
    const ids = config.productIds;
    if (ids && ids.length > 0) {
      const picked = byRule.filter((p) => ids.includes(p._id));
      if (picked.length > 0) return picked;
    }
    return byRule;
  }, [docs, rule, config.productIds]);

  /** Brands derived 100% from the DB — most products first, then alphabet.
   *  A brand with no products in this section never appears, and a new
   *  brand added to the database appears automatically. */
  const brandCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of matched) {
      const b = productBrand(p);
      counts.set(b, (counts.get(b) ?? 0) + 1);
    }
    const pref = preferredBrands.filter((b) => counts.has(b));
    const rest = [...counts.entries()]
      .filter(([b]) => !preferredBrands.includes(b))
      .sort((a, b2) => {
        if (b2[1] !== a[1]) return b2[1] - a[1];
        return a[0].localeCompare(b2[0], "ar");
      })
      .map(([b]) => b);
    return [...pref, ...rest];
  }, [matched, preferredBrands]);

  /** Chips: always DB-derived for the match-all section; otherwise an admin
   *  brand list wins (CMS), falling back to the DB-derived set. */
  const chips = useMemo(() => {
    if (!rule.matchAll && config.brands && config.brands.length > 0) {
      return config.brands;
    }
    return brandCounts;
  }, [config.brands, brandCounts, rule.matchAll]);

  // Keep the filter valid if available chips change (admin edits).
  useEffect(() => {
    if (activeBrand !== null && chips.length > 0 && !chips.includes(activeBrand)) {
      setActiveBrand(null);
    }
  }, [chips, activeBrand]);

  const title = config.title?.trim() || defaultTitle || rule.title;

  /** Visible products — the match-all rule shows EVERYTHING (no count cap). */
  const visible = useMemo(() => {
    const list = activeBrand
      ? matched.filter((p) => productBrand(p) === activeBrand)
      : matched;
    const sorted = sortForRule(rule, list);
    return rule.matchAll ? sorted : sorted.slice(0, config.maxCount ?? 12);
  }, [matched, activeBrand, rule, config.maxCount]);

  const toggleCompare = useCallback((p: StoreProduct) => {
    setCompare((prev) => {
      if (prev.some((x) => x.id === p.id)) {
        toast.info("أُزيل من المقارنة", { description: p.name });
        return prev.filter((x) => x.id !== p.id);
      }
      if (prev.length >= 4) {
        toast.error("حد المقارنة 4 منتجات", {
          description: "أزل أحد المنتجات لإضافة منتج جديد.",
        });
        return prev;
      }
      toast.success("أُضيف إلى المقارنة", { description: p.name });
      return [...prev, p];
    });
  }, []);

  const clearCompare = useCallback(() => setCompare([]), []);

  // CMS visibility: the section only renders when enabled in لوحة التحكم.
  if (!config.enabled) return null;
  const isLoading = data === undefined;

  return (
    <section
      id="products"
      className={cn(
        "scroll-mt-24 py-16 sm:py-20",
        tone === "mist" ? "bg-mist" : "bg-white",
        compare.length > 0 && "pb-24",
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Centered title — thin gold divider lines + small circle */}
        <FadeUp>
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <span className="h-px w-14 bg-gradient-to-l from-transparent via-gold/70 to-gold sm:w-24" />
            <span className="size-2 rotate-45 rounded-[2px] bg-gold shadow-gold" />
            <span className="h-px w-14 bg-gradient-to-r from-transparent via-gold/70 to-gold sm:w-24" />
          </div>
          <h2 className="font-display mt-4 text-center text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {title}
          </h2>
          {defaultSubtitle && (
            <p className="mx-auto mt-2 max-w-xl text-center text-sm leading-relaxed text-ink/55">
              {defaultSubtitle}
            </p>
          )}
        </FadeUp>

        {/* Dynamic brand circles — one horizontal row, scrollable when long */}
        {isLoading ? (
          <div className="mt-8 flex items-center justify-start gap-3 overflow-hidden lg:justify-center">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex shrink-0 flex-col items-center gap-2">
                <div className="size-14 animate-pulse rounded-full bg-ink/8 sm:size-16" />
                <div className="h-3 w-12 animate-pulse rounded-full bg-ink/5" />
              </div>
            ))}
          </div>
        ) : (
          <FadeUp delay={0.06}>
            <div className="no-scrollbar mt-8 flex items-start justify-start gap-3 overflow-x-auto pb-1.5 lg:justify-center">
              {/* ALL — active by default, brand accent */}
              <button
                type="button"
                onClick={() => setActiveBrand(null)}
                className="flex shrink-0 cursor-pointer flex-col items-center gap-1.5"
                aria-pressed={activeBrand === null}
              >
                <span
                  className={cn(
                    "flex size-14 items-center justify-center rounded-full border-2 font-display text-sm font-black transition-all duration-300 active:scale-95 sm:size-16",
                    activeBrand === null
                      ? "border-brand bg-brand text-white shadow-brand ring-4 ring-brand/15"
                      : "border-ink/10 bg-white text-ink/55 hover:border-brand/50 hover:text-brand",
                  )}
                >
                  الكل
                </span>
              </button>

              {chips.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setActiveBrand(activeBrand === b ? null : b)}
                  className="flex shrink-0 cursor-pointer flex-col items-center gap-1.5"
                  aria-pressed={activeBrand === b}
                >
                  <span
                    className={cn(
                      "flex size-14 items-center justify-center rounded-full border-2 font-display text-lg font-black uppercase transition-all duration-300 active:scale-95 sm:size-16",
                      activeBrand === b
                        ? "border-brand bg-brand text-white shadow-brand ring-4 ring-brand/15"
                        : "border-ink/10 bg-white text-ink/60 hover:border-gold/60 hover:text-brand-deep hover:shadow-soft",
                    )}
                  >
                    {b === "أخرى" ? "؟" : b.charAt(0)}
                  </span>
                  <span
                    className={cn(
                      "max-w-16 truncate text-center text-[11px] font-semibold",
                      activeBrand === b ? "text-brand-deep" : "text-ink/55",
                    )}
                  >
                    {b}
                  </span>
                </button>
              ))}
            </div>
          </FadeUp>
        )}

        {/* One compact responsive grid — 2 / 3 / 4 / 5 / 6 columns */}
        {isLoading ? (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {Array.from({ length: 10 }).map((_, i) => (
              <ProductsCardSkeleton key={i} />
            ))}
          </div>
        ) : matched.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-3xl border border-dashed border-ink/15 bg-mist/60 px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-white text-ink/40 shadow-soft">
              <EmptyIcon className="size-7" />
            </span>
            <p className="font-display mt-4 text-lg font-bold text-ink">
              لا توجد منتجات في هذا القسم حالياً
            </p>
            <p className="mt-1 text-sm text-ink/55">
              منتجات جديدة تُضاف باستمرار — عد قريباً
            </p>
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-3xl border border-dashed border-ink/15 bg-mist/60 px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-white text-ink/40 shadow-soft">
              <EmptyIcon className="size-7" />
            </span>
            <p className="font-display mt-4 text-lg font-bold text-ink">
              لا توجد منتجات لهذه الماركة حالياً
            </p>
            <p className="mt-1 text-sm text-ink/55">
              منتجات جديدة تُضاف باستمرار — عد قريباً
            </p>
            <button
              type="button"
              onClick={() => setActiveBrand(null)}
              className="btn-shine mt-6 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-95"
            >
              عرض جميع {title}
            </button>
          </div>
        ) : (
          <FadeUp delay={0.1}>
            <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {visible.map((p) => (
                <ProductsCard
                  key={p._id}
                  product={toStoreProduct(p)}
                  isComparing={compare.some((c) => c.id === p._id)}
                  onToggleCompare={toggleCompare}
                  onQuickView={setQuickView}
                />
              ))}
            </div>
          </FadeUp>
        )}

        <CompareDialog
          open={compareOpen}
          onOpenChange={setCompareOpen}
          products={compare}
          onRemove={toggleCompare}
        />
        <QuickViewDialog product={quickView} onClose={() => setQuickView(null)} />
      </div>

      {/* Dedicated compare dock — fixed at the bottom, always reachable while
          comparing. Shows every compared device with its thumbnail. */}
      {compare.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 sm:bottom-6">
          <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-2xl border border-gold/30 bg-white/95 py-2 pr-3 pl-2 shadow-lift backdrop-blur">
            <div className="flex items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand-deep">
                <Scale className="size-4" />
              </span>
              <span className="hidden text-xs font-bold text-ink/70 md:block">
                المقارنة
              </span>
            </div>
            <div className="flex -space-x-2">
              {compare.map((p) => (
                <div
                  key={p.id}
                  className="size-10 overflow-hidden rounded-xl border-2 border-white bg-white shadow-soft"
                >
                  <img
                    src={p.image}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full object-contain p-0.5"
                  />
                </div>
              ))}
            </div>
            <span className="shrink-0 text-xs font-bold text-ink/55">
              {compare.length} / 4
            </span>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="btn-shine flex shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-bold text-white shadow-brand transition-all hover:bg-brand-deep active:scale-95"
            >
              <Scale className="size-3.5" />
              قارن الآن
            </button>
            <button
              type="button"
              onClick={clearCompare}
              aria-label="مسح المقارنة"
              className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ink/10 text-ink/50 transition-all hover:border-brand/40 hover:text-brand active:scale-90"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

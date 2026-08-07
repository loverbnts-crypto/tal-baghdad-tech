import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { useCart } from "@/lib/cart";
import { formatIQD, type StoreProduct } from "@/lib/store-data";
import {
  productBrand,
  productMatchesRule,
  sortBrands,
  sortForRule,
  type SectionRule,
  type StoreSectionConfig,
} from "@/lib/store-sections";
import { storeStockStatus, toStoreProduct } from "@/lib/storefront";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FadeUp } from "@/components/store/Section";
import { useQuery } from "convex/react";
import {
  Eye,
  Heart,
  Scale,
  ShoppingCart,
  Smartphone,
  Star,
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
/*  BrandGridSection — the ONLY product layout on the homepage.        */
/*                                                                     */
/*  Used for the two homepage product areas (Phones + Laptops):        */
/*  centered title → brand filter chips → one responsive grid.         */
/*  Everything is data-driven from the products table, so لوحة التحكم  */
/*  keeps controlling products, prices, images, brands, badges and     */
/*  visibility. No second slider, no duplicated products.              */
/*                                                                     */
/*  The section ALWAYS renders when enabled (a "coming soon" state is   */
/*  shown while the section has no matching products yet), so a fixed   */
/*  homepage area like الهواتف can never silently disappear.            */
/* ------------------------------------------------------------------ */

/** Fixed phone brand chips (always shown, like premium storefronts). */
export const PHONE_BRANDS = [
  "Apple",
  "Samsung",
  "Honor",
  "Xiaomi",
  "Realme",
  "Poco",
  "Infinix",
  "Tecno",
  "Nokia",
  "Motorola",
];

/** Preferred ordering for laptop brand chips derived from the database. */
export const LAPTOP_BRANDS = [
  "Apple",
  "Lenovo",
  "Dell",
  "HP",
  "Asus",
  "Acer",
  "MSI",
  "Huawei",
  "Samsung",
  "Xiaomi",
  "Toshiba",
  "Razer",
];

/** The four premium corner badges. Admin-set "مميز" wins; otherwise one is
 *  chosen stably per product so every card feels curated. */
interface PremiumBadge {
  emoji: string;
  label: string;
  className: string;
}

const PREMIUM_BADGES: PremiumBadge[] = [
  {
    emoji: "⭐",
    label: "اختيارنا",
    className: "bg-gold-grad text-white shadow-gold",
  },
  {
    emoji: "🔥",
    label: "الأكثر طلباً",
    className: "bg-brand text-white shadow-brand",
  },
  {
    emoji: "💎",
    label: "مميز",
    className: "bg-ink text-white shadow-soft",
  },
  {
    emoji: "✔",
    label: "موصى به",
    className: "bg-white text-brand-deep shadow-soft ring-1 ring-gold/40",
  },
];

function productBadge(product: StoreProduct): PremiumBadge {
  if (product.badge === "مميز") return PREMIUM_BADGES[2];
  let h = 0;
  for (const c of product.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PREMIUM_BADGES[h % PREMIUM_BADGES.length];
}

/* ------------------------------------------------------------------ */
/*  Compact product card                                               */
/* ------------------------------------------------------------------ */

/** The premium product card used by the grid and the related sliders.
 *  The compare button only renders when a compare handler is provided
 *  (the grid wires it to the compare tray; sliders omit it). */
export function ProductCard({
  product,
  isComparing,
  onToggleCompare,
}: {
  product: StoreProduct;
  isComparing: boolean;
  onToggleCompare?: (p: StoreProduct) => void;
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
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-ink/8 bg-white shadow-soft transition-all duration-300 ease-out hover:z-10 hover:scale-[1.03] hover:border-gold/40 hover:shadow-lift"
    >
      {/* Uniform image container — identical size for every card */}
      <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-[#faf7f7] to-white">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Corner ribbon badge (top-left) — premium pick */}
        <span
          className={cn(
            "absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black shadow-soft",
            badge.className,
          )}
        >
          <span aria-hidden="true">{badge.emoji}</span>
          {badge.label}
        </span>

        {/* Wishlist heart (top-right) */}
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

        {isUsed && (
          <span className="absolute right-2 bottom-2 z-10 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-bold text-white shadow-soft backdrop-blur">
            {product.condition}
          </span>
        )}
        {product.oldPrice && product.oldPrice > product.price && (
          <span className="absolute bottom-2 left-2 z-10 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white shadow-brand">
            وفّر {formatIQD(product.oldPrice - product.price)}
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
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand-deep">
            {product.brand || product.category}
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-ink/55">
            <Star className="size-3 fill-gold text-gold" />
            {product.rating}
          </span>
        </div>

        <h3 className="font-display mt-2 line-clamp-2 text-[13px] font-bold leading-snug text-ink transition-colors group-hover:text-brand-deep">
          {product.name}
        </h3>

        {/* Top 4 specs */}
        {specs.length > 0 && (
          <ul className="mt-2 space-y-1">
            {specs.map((spec, i) => (
              <li
                key={i}
                className="flex items-center gap-1.5 text-[11px] leading-tight text-ink/60"
              >
                <span className="size-1 shrink-0 rounded-full bg-gold" />
                <span className="line-clamp-1">{spec}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Price */}
        <div className="mt-auto flex items-end gap-1.5 pt-2.5">
          <span className="font-display text-lg font-black tracking-tight text-brand">
            {formatIQD(product.price)}
          </span>
          {product.oldPrice && (
            <span className="mb-0.5 text-[11px] text-ink/35 line-through">
              {formatIQD(product.oldPrice)}
            </span>
          )}
        </div>

        {/* Actions: add to cart / compare (optional) / details */}
        <div className="mt-3 flex gap-1.5">
          <button
            type="button"
            onClick={handleAdd}
            disabled={outOfStock}
            aria-label="أضف إلى السلة"
            className={cn(
              "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all active:scale-95",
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
                "flex size-9 shrink-0 items-center justify-center rounded-full border transition-all hover:scale-105 active:scale-90",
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
              openDetails();
            }}
            aria-label="عرض التفاصيل"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/60 transition-all hover:scale-105 hover:border-brand/40 hover:text-brand active:scale-90"
          >
            <Eye className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-ink/5 bg-white shadow-soft">
      <div className="aspect-square w-full bg-gradient-to-br from-[#f6f2f2] to-[#fafafa]" />
      <div className="space-y-2.5 p-3.5">
        <div className="flex items-center justify-between">
          <div className="h-4 w-16 rounded-full bg-ink/8" />
          <div className="h-3 w-8 rounded-full bg-ink/8" />
        </div>
        <div className="h-4 w-4/5 rounded-full bg-ink/8" />
        <div className="h-3 w-full rounded-full bg-ink/5" />
        <div className="h-3 w-3/4 rounded-full bg-ink/5" />
        <div className="h-6 w-1/3 rounded-full bg-brand/10" />
        <div className="flex gap-1.5 pt-1">
          <div className="h-9 flex-1 rounded-full bg-ink/5" />
          <div className="size-9 rounded-full bg-ink/5" />
          <div className="size-9 rounded-full bg-ink/5" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Compare tray + modal (contained in the section)                    */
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
                            className="aspect-square w-full object-cover"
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
/*  The section itself                                                 */
/* ------------------------------------------------------------------ */

export default function BrandGridSection({
  config,
  rule,
  icon = "📱",
  defaultTitle,
  defaultSubtitle,
  staticBrands,
  preferredBrands = [],
  emptyIcon: EmptyIcon = Smartphone,
  tone = "white",
}: {
  config: StoreSectionConfig;
  rule: SectionRule;
  /** Emoji inside the gold title ring. */
  icon?: string;
  /** Fallback title when the admin hasn't set an override. */
  defaultTitle?: string;
  defaultSubtitle?: string;
  /** Chips that always appear (e.g. the fixed phone brand list). */
  staticBrands?: string[];
  /** Preferred ordering for chips derived from the database. */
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

  /** Section products — rule-matched, or the exact picks the admin chose. */
  const matched = useMemo(() => {
    const byRule = docs.filter((p) => productMatchesRule(rule, p));
    const ids = config.productIds;
    if (ids && ids.length > 0) {
      const picked = byRule.filter((p) => ids.includes(p._id));
      if (picked.length > 0) return picked;
    }
    return byRule;
  }, [docs, rule, config.productIds]);

  /** Chips: admin-set brands win, then a fixed list, then DB-derived. */
  const dataBrands = useMemo(() => {
    const set = new Set(matched.map(productBrand));
    return sortBrands([...set], preferredBrands);
  }, [matched, preferredBrands]);

  const chips = useMemo(() => {
    if (config.brands && config.brands.length > 0) return config.brands;
    if (staticBrands && staticBrands.length > 0) return staticBrands;
    return dataBrands;
  }, [config.brands, staticBrands, dataBrands]);

  // Keep the filter valid if the available chips change (admin edits).
  useEffect(() => {
    if (activeBrand !== null && chips.length > 0 && !chips.includes(activeBrand)) {
      setActiveBrand(null);
    }
  }, [chips, activeBrand]);

  const title = config.title?.trim() || defaultTitle || rule.title;

  const visible = useMemo(() => {
    const list = activeBrand
      ? matched.filter((p) => productBrand(p) === activeBrand)
      : matched;
    return sortForRule(rule, list).slice(0, config.maxCount ?? 10);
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

  // The section always renders when enabled — an empty state is shown while
  // it has no matching products yet, so it never silently disappears.
  if (!config.enabled) return null;
  const isLoading = data === undefined;

  return (
    <section
      className={cn("py-16 sm:py-20", tone === "mist" ? "bg-mist" : "bg-white")}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Centered title with horizontal divider lines on both sides */}
        <FadeUp>
          <div className="flex items-center justify-center gap-3 sm:gap-6">
            <span className="h-px w-14 bg-gradient-to-l from-transparent via-gold/70 to-gold sm:w-28" />
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-2xl ring-1 ring-gold/30">
              {icon}
            </span>
            <span className="h-px w-14 bg-gradient-to-r from-transparent via-gold/70 to-gold sm:w-28" />
          </div>
          <h2 className="font-display mt-4 text-center text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {title}
          </h2>
          {defaultSubtitle && (
            <p className="mx-auto mt-2 max-w-xl text-center text-sm leading-relaxed text-ink/55 sm:text-base">
              {defaultSubtitle}
            </p>
          )}
        </FadeUp>

        {/* Brand filter — one horizontal row, filters instantly */}
        <FadeUp delay={0.08}>
          <div className="no-scrollbar mt-8 flex items-center justify-start gap-2 overflow-x-auto pb-1 lg:justify-center">
            <button
              type="button"
              onClick={() => setActiveBrand(null)}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all duration-300 active:scale-95",
                activeBrand === null
                  ? "bg-brand text-white shadow-brand"
                  : "border border-ink/10 bg-white text-ink/60 hover:border-brand/40 hover:text-brand-deep",
              )}
            >
              الكل
            </button>
            {chips.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setActiveBrand(activeBrand === b ? null : b)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all duration-300 active:scale-95",
                  activeBrand === b
                    ? "bg-brand text-white shadow-brand"
                    : "border border-ink/10 bg-white text-ink/60 hover:border-brand/40 hover:text-brand-deep",
                )}
              >
                {b}
              </button>
            ))}
          </div>
        </FadeUp>

        {/* Product grid — 2 mobile / 3 tablet / 4 laptop / 5 desktop */}
        {isLoading ? (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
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
            <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {visible.map((p) => (
                <ProductCard
                  key={p._id}
                  product={toStoreProduct(p)}
                  isComparing={compare.some((c) => c.id === p._id)}
                  onToggleCompare={toggleCompare}
                />
              ))}
            </div>
          </FadeUp>
        )}

        {/* Compare tray */}
        {compare.length > 0 && (
          <div className="sticky bottom-4 z-30 mt-8 flex justify-center">
            <div className="flex items-center gap-3 rounded-2xl border border-gold/30 bg-white/95 px-4 py-2.5 shadow-lift backdrop-blur">
              <div className="flex -space-x-2">
                {compare.map((p) => (
                  <div
                    key={p.id}
                    className="size-10 overflow-hidden rounded-xl border-2 border-white shadow-soft"
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
              <span className="hidden text-xs text-ink/55 sm:block">
                {compare.length} من 4
              </span>
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="btn-shine flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-bold text-white shadow-brand transition-all hover:bg-brand-deep active:scale-95"
              >
                <Scale className="size-3.5" />
                قارن الآن
              </button>
              <button
                type="button"
                onClick={clearCompare}
                aria-label="مسح المقارنة"
                className="flex size-8 items-center justify-center rounded-full border border-ink/10 text-ink/50 transition-all hover:border-brand/40 hover:text-brand active:scale-90"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        )}

        <CompareDialog
          open={compareOpen}
          onOpenChange={setCompareOpen}
          products={compare}
          onRemove={toggleCompare}
        />
      </div>
    </section>
  );
}

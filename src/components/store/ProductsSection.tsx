import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FadeUp, LineTitle } from "@/components/store/Section";
import { useCart } from "@/lib/cart";
import { useCompare } from "@/lib/compare";
import { formatIQD, type StoreProduct } from "@/lib/store-data";
import {
  productBrand,
  productMatchesRule,
  sortForRule,
  type SectionRule,
  type StoreSectionConfig,
} from "@/lib/store-sections";
import {
  normalizeForSearch,
  PLACEHOLDER_IMAGE,
  productMatchesQuery,
  storeStockStatus,
  toStoreProduct,
  useStorefront,
} from "@/lib/storefront";
import { cn } from "@/lib/utils";
import { useWishlist } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import {
  ArrowLeft,
  Battery,
  Camera,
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
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
} from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  ProductsSection — the homepage product area.                      */
/*                                                                     */
/*  Cards follow the compact reference style (Alamani): small, tidy,   */
/*  with the orange «ننصح به» ribbon on the devices that truly stand   */
/*  out (featured first, then the highest customer ratings). The eye   */
/*  button opens a COMPACT quick view; compare lives in the shared     */
/*  localStorage store with entry points in the navbar + card toggle.  */
/*                                                                     */
/*  Live search: the navbar query filters every section down to the    */
/*  matching products (name, brand, category, specs…). Sections with   */
/*  no matches hide themselves while searching, so the visitor lands   */
/*  directly on the sections that contain their results.               */
/*                                                                     */
/*  Mobile UX: below lg the products become a horizontal swipe rail    */
/*  (scroll-snap, hidden scrollbar, the next card peeks in so visitors */
/*  see there is more to swipe). The approved desktop grid renders     */
/*  unchanged on lg: and up.                                           */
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
/*  Compact product card — matches the approved reference layout:      */
/*  «ننصح به» ribbon (or DB badge) top-right, heart top-left, centred  */
/*  image, title, one spec line, price, three small actions.           */
/* ------------------------------------------------------------------ */

function ProductsCard({
  product,
  recommended,
  isComparing,
  onToggleCompare,
  onQuickView,
}: {
  product: StoreProduct;
  recommended: boolean;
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
  const specLine = product.specs.slice(0, 2).join(" · ");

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
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-ink/8 bg-white p-2.5 shadow-soft transition-all duration-300 ease-out hover:-translate-y-1 hover:border-gold/50 hover:shadow-lift"
    >
      {/* Top row — ribbon / badge + wishlist heart */}
      <div className="flex items-start justify-between gap-1">
        {recommended ? (
          <span className="inline-flex -rotate-6 items-center rounded-md bg-gradient-to-l from-orange-400 to-orange-600 px-2 py-0.5 text-[9px] font-black tracking-wide text-white shadow-brand">
            ننصح به
          </span>
        ) : badge ? (
          <span
            className={cn(
              "inline-flex items-center rounded-md px-2 py-0.5 text-[9px] font-black tracking-wide text-white shadow-soft",
              badge.className,
            )}
          >
            {badge.label}
          </span>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={handleHeart}
          aria-label={liked ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
          aria-pressed={liked}
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full transition-all hover:scale-110 active:scale-90",
            liked ? "text-brand" : "text-ink/35 hover:text-brand",
          )}
        >
          <Heart className={cn("size-3.5", liked && "fill-brand")} />
        </button>
      </div>

      {/* Centred image */}
      <div className="relative mt-2 overflow-hidden rounded-xl border border-ink/5 bg-gradient-to-br from-[#faf7f7] to-white">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.src !== PLACEHOLDER_IMAGE) img.src = PLACEHOLDER_IMAGE;
          }}
          className="aspect-[4/3] w-full object-contain p-1.5 transition-transform duration-500 group-hover:scale-105"
        />
        {/* Savings chip (DB oldPrice only) */}
        {product.oldPrice && product.oldPrice > product.price && (
          <span className="absolute bottom-1.5 left-1.5 z-10 rounded-full bg-brand px-1.5 py-0.5 text-[8px] font-bold text-white shadow-brand">
            وفّر {formatIQD(product.oldPrice - product.price)}
          </span>
        )}
        {/* Used-condition chip (DB condition only) */}
        {isUsed && (
          <span className="absolute bottom-1.5 right-1.5 z-10 rounded-full bg-ink/85 px-1.5 py-0.5 text-[8px] font-bold text-white shadow-soft">
            {product.condition}
          </span>
        )}
        {outOfStock && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
            <span className="rounded-full bg-brand px-2 py-0.5 text-[9px] font-bold text-white shadow-brand">
              نفذت الكمية
            </span>
          </div>
        )}
      </div>

      {/* Title */}
      <h3
        title={product.name}
        className="font-display mt-2 truncate text-[12px] font-bold leading-tight text-ink"
      >
        {product.name}
      </h3>

      {/* One spec line (grey) */}
      {specLine && (
        <p className="mt-1 truncate text-[10px] leading-snug text-ink/45">{specLine}</p>
      )}

      {/* Price */}
      <div className="mt-auto flex items-end gap-1 pt-2">
        <span className="font-display text-sm font-black tracking-tight text-brand">
          {formatIQD(product.price)}
        </span>
        {product.oldPrice && product.oldPrice > product.price && (
          <span className="pb-0.5 text-[10px] text-ink/35 line-through">
            {formatIQD(product.oldPrice)}
          </span>
        )}
      </div>

      {/* Three small actions — cart (outline) / compare (outline) / quick view (solid) */}
      <div className="mt-2 flex gap-1.5">
        <button
          type="button"
          onClick={handleAdd}
          disabled={outOfStock}
          aria-label="أضف إلى السلة"
          className={cn(
            "flex h-8 flex-1 items-center justify-center rounded-full border transition-all active:scale-95",
            outOfStock
              ? "border-ink/10 text-ink/30"
              : "border-brand/30 text-brand hover:bg-brand hover:text-white",
          )}
        >
          <ShoppingCart className="size-3.5" />
        </button>
        {onToggleCompare && (
          <button
            type="button"
            onClick={handleCompare}
            aria-pressed={isComparing}
            aria-label={isComparing ? "إزالة من المقارنة" : "أضف إلى المقارنة"}
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full border transition-all active:scale-95",
              isComparing
                ? "border-gold bg-gold/15 text-gold-deep"
                : "border-brand/30 text-brand hover:bg-brand hover:text-white",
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
          className="flex h-8 flex-1 items-center justify-center rounded-full bg-brand text-white shadow-brand transition-all hover:bg-brand-deep active:scale-95"
        >
          <Eye className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function ProductsCardSkeleton() {
  return (
    <div className="animate-pulse flex h-full flex-col overflow-hidden rounded-2xl border border-ink/5 bg-white p-2.5 shadow-soft">
      <div className="flex items-start justify-between">
        <div className="h-4 w-14 rounded-md bg-orange-200/60" />
        <div className="size-7 rounded-full bg-ink/8" />
      </div>
      <div className="mt-2 aspect-[4/3] w-full rounded-xl bg-gradient-to-br from-[#f6f2f2] to-[#fafafa]" />
      <div className="mt-2 h-3 w-4/5 rounded-full bg-ink/8" />
      <div className="mt-1.5 h-2.5 w-full rounded-full bg-ink/5" />
      <div className="mt-2 h-4 w-1/3 rounded-full bg-brand/10" />
      <div className="mt-2 flex gap-1.5">
        <div className="h-8 flex-1 rounded-full bg-ink/5" />
        <div className="size-8 rounded-full bg-ink/5" />
        <div className="h-8 flex-1 rounded-full bg-ink/5" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Compact quick view modal — the eye button opens device details.   */
/*  Small on purpose: horizontal (image | details) on desktop, and on  */
/*  phones it fits the screen height with internal scrolling.         */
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
      <DialogContent
        className="w-full max-w-2xl overflow-hidden p-0 sm:max-w-2xl sm:p-0"
        style={{ maxHeight: "min(85vh, 620px)" }}
      >
        <div className="flex max-h-full flex-col overflow-y-auto sm:flex-row sm:overflow-hidden">
          {/* Image side */}
          <div className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-t-2xl bg-gradient-to-br from-[#faf7f7] to-white sm:w-2/5 sm:rounded-l-none sm:rounded-r-2xl">
            <img
              src={product.image}
              alt={product.name}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== PLACEHOLDER_IMAGE) img.src = PLACEHOLDER_IMAGE;
              }}
              className="aspect-square w-full object-contain p-3 sm:p-4"
            />
            {badge && (
              <span
                className={cn(
                  "absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-black shadow-soft",
                  badge.className,
                )}
              >
                {badge.label}
              </span>
            )}
            {outOfStock && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
                <span className="rounded-full bg-brand px-3 py-1 text-[10px] font-bold text-white shadow-brand">
                  نفذت الكمية
                </span>
              </div>
            )}
          </div>

          {/* Details side */}
          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto p-5 sm:p-6">
            {/* معرفة المزيد — top-left action that opens the full product page */}
            <div className="mb-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/product/${product.id}`);
                }}
                className="group inline-flex items-center gap-1 rounded-full border border-ink/10 px-3 py-1 text-[11px] font-bold text-ink/60 transition-all hover:border-gold hover:text-gold-deep active:scale-95"
              >
                <ArrowLeft className="size-3 transition-transform group-hover:-translate-x-0.5" />
                معرفة المزيد
              </button>
            </div>

            <DialogHeader className="text-start">
              <p className="text-[10px] font-bold tracking-wide text-gold-deep">
                {product.brand || product.category}
              </p>
              <DialogTitle className="font-display text-lg font-extrabold leading-snug text-ink sm:text-xl">
                {product.name}
              </DialogTitle>
            </DialogHeader>

            {/* Category + condition chips */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand-deep">
                {product.category}
              </span>
              {isUsed && (
                <span className="rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {product.condition}
                </span>
              )}
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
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
            <div className="mt-4 flex flex-wrap items-end gap-x-2 gap-y-0.5">
              <span className="font-display text-2xl font-black tracking-tight text-brand">
                {formatIQD(product.price)}
              </span>
              {product.oldPrice && product.oldPrice > product.price && (
                <span className="mb-1 text-xs text-ink/35 line-through">
                  {formatIQD(product.oldPrice)}
                </span>
              )}
            </div>

            {/* Key specs — real DB values */}
            {product.specs.length > 0 && (
              <ul className="mt-4 space-y-1.5">
                {product.specs.slice(0, 5).map((spec, i) => {
                  const Icon = specIcon(spec);
                  return (
                    <li
                      key={i}
                      className="flex items-center gap-1.5 text-xs text-ink/70"
                    >
                      <Icon className="size-3.5 shrink-0 text-gold" strokeWidth={2.1} />
                      <span className="truncate">{spec}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {product.description && (
              <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-ink/55">
                {product.description}
              </p>
            )}

            {/* Actions */}
            <div className="mt-auto pt-5">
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
                    "btn-shine flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all active:scale-95",
                    outOfStock
                      ? "bg-ink/10 text-ink/40"
                      : "bg-brand text-white shadow-brand hover:-translate-y-0.5 hover:bg-brand-deep",
                  )}
                >
                  <ShoppingCart className="size-3.5" />
                  {outOfStock ? "غير متوفر" : "أضف للسلة"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product)}
                  aria-label={liked ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
                  aria-pressed={liked}
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition-all hover:scale-105 active:scale-90",
                    liked
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-ink/15 text-ink/60 hover:border-brand/50 hover:text-brand",
                  )}
                >
                  <Heart className={cn("size-4", liked && "fill-brand")} />
                </button>
              </div>
            </div>
          </div>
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
  sectionId = "products",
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
  /** Anchor id — distinct per section (products / accessories / …). */
  sectionId?: string;
}) {
  const data = useQuery(api.products.publicList);
  const docs = useMemo(() => (data?.products ?? []) as Doc<"products">[], [data]);
  const [activeBrand, setActiveBrand] = useState<string | null>(null);
  const [quickView, setQuickView] = useState<StoreProduct | null>(null);
  const { items: compare, toggle: toggleCompare } = useCompare();

  /* Live search — the navbar query filters this section down to the
     products that actually match (name, brand, category, specs…). */
  const { searchQuery, setSearchQuery } = useStorefront();
  const searching = searchQuery.trim().length > 0;
  const needle = searching ? normalizeForSearch(searchQuery) : "";

  /** Section products filtered by the rule (category keywords). For the
   *  match-all rule (homepage «المنتجات») this is EVERY uploaded product. */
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

  /** Products of this section that match the active search query. */
  const sectionProducts = useMemo(
    () =>
      needle
        ? matched.filter((p) => productMatchesQuery(p, needle))
        : matched,
    [matched, needle],
  );

  /** «ننصح به» picks — the devices that truly stand out. Featured products
   *  (مميز) always lead; the rest follow by highest rating, then most
   *  reviews as a tie-breaker. Capped so the ribbon stays exclusive. */
  const recommendedIds = useMemo(() => {
    const ranked = [...sectionProducts].sort((a, b) => {
      const fa = a.featured ? 1 : 0;
      const fb = b.featured ? 1 : 0;
      if (fa !== fb) return fb - fa;
      const ra = toStoreProduct(a).rating;
      const rb = toStoreProduct(b).rating;
      if (rb !== ra) return rb - ra;
      return (toStoreProduct(b).reviews ?? 0) - (toStoreProduct(a).reviews ?? 0);
    });
    return new Set(ranked.slice(0, 8).map((p) => p._id));
  }, [sectionProducts]);

  /** Brands derived 100% from the DB — most products first, then alphabet.
   *  A brand with no products in this section never appears, and a new
   *  brand added to the database appears automatically. */
  const brandCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of sectionProducts) {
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
  }, [sectionProducts, preferredBrands]);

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

  // A new search always starts from the «الكل» brand filter.
  useEffect(() => {
    if (searching) setActiveBrand(null);
  }, [searching, needle]);

  const title = config.title?.trim() || defaultTitle || rule.title;

  /** Visible products — the match-all rule shows EVERYTHING (no count cap);
   *  while searching, every match is shown (no count cap) so the user sees
   *  the full result set instead of a truncated grid. */
  const visible = useMemo(() => {
    const list = activeBrand
      ? sectionProducts.filter((p) => productBrand(p) === activeBrand)
      : sectionProducts;
    const sorted = sortForRule(rule, list);
    return rule.matchAll || searching
      ? sorted
      : sorted.slice(0, config.maxCount ?? 12);
  }, [sectionProducts, activeBrand, rule, config.maxCount, searching]);

  // CMS visibility: the section only renders when enabled in لوحة التحكم,
  // and while searching a section with no matches hides itself so the
  // visitor lands directly on the sections that DO contain results.
  if (!config.enabled || (searching && sectionProducts.length === 0)) return null;
  const isLoading = data === undefined;

  return (
    <section
      id={sectionId}
      className={cn(
        "scroll-mt-24 py-12 sm:py-14",
        tone === "mist" ? "bg-mist" : "bg-white",
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Compact centred title — the word between two gold lines */}
        <LineTitle
          title={title}
          subtitle={defaultSubtitle}
        />

        {/* Dynamic brand circles — one horizontal row, scrollable when long.
            On phones this is already a touch-swipe rail (hidden scrollbar);
            the chips come from the DB/CMS, never hardcoded. */}
        {isLoading ? (
          <div className="mt-6 flex items-center justify-start gap-3 overflow-hidden lg:justify-center">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex shrink-0 flex-col items-center gap-2">
                <div className="size-12 animate-pulse rounded-full bg-ink/8 sm:size-14" />
                <div className="h-2.5 w-10 animate-pulse rounded-full bg-ink/5" />
              </div>
            ))}
          </div>
        ) : (
          <FadeUp delay={0.06}>
            <div className="no-scrollbar mt-6 flex items-start justify-start gap-3 overflow-x-auto overscroll-x-contain pb-1.5 lg:justify-center">
              {/* ALL — active by default, brand accent */}
              <button
                type="button"
                onClick={() => setActiveBrand(null)}
                className="flex shrink-0 cursor-pointer flex-col items-center gap-1.5"
                aria-pressed={activeBrand === null}
              >
                <span
                  className={cn(
                    "flex size-12 items-center justify-center rounded-full border-2 font-display text-sm font-black transition-all duration-300 active:scale-95 sm:size-14",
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
                      "flex size-12 items-center justify-center rounded-full border-2 font-display text-base font-black uppercase transition-all duration-300 active:scale-95 sm:size-14",
                      activeBrand === b
                        ? "border-brand bg-brand text-white shadow-brand ring-4 ring-brand/15"
                        : "border-ink/10 bg-white text-ink/60 hover:border-gold/60 hover:text-brand-deep hover:shadow-soft",
                    )}
                  >
                    {b === "أخرى" ? "؟" : b.charAt(0)}
                  </span>
                  <span
                    className={cn(
                      "max-w-16 truncate text-center text-[10px] font-semibold",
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

        {/* Products — on phones/tablets a horizontal swipe rail (scroll-snap,
            hidden scrollbar, the next card peeks in); on desktop the approved
            responsive grid, byte-identical to before. */}
        {isLoading ? (
          <>
            <div className="no-scrollbar -mx-4 mt-5 flex gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:-mx-6 sm:px-6 lg:hidden">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-full w-[64%] shrink-0 sm:w-[44%] md:w-[34%]">
                  <ProductsCardSkeleton />
                </div>
              ))}
            </div>
            <div className="mt-8 hidden grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {Array.from({ length: 10 }).map((_, i) => (
                <ProductsCardSkeleton key={i} />
              ))}
            </div>
          </>
        ) : matched.length === 0 ? (
          <div className="mt-8 flex flex-col items-center justify-center rounded-3xl border border-dashed border-ink/15 bg-mist/60 px-6 py-14 text-center">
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
          <div className="mt-8 flex flex-col items-center justify-center rounded-3xl border border-dashed border-ink/15 bg-mist/60 px-6 py-14 text-center">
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
            {/* Mobile & tablet — horizontal swipe rail: cards snap cleanly
                and the next card peeks in so visitors see there is more.
                ~1.5 cards visible on phones, 2+ on tablets. */}
            <div className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:-mx-6 sm:px-6 lg:hidden">
              {visible.map((p) => (
                <div key={p._id} className="h-full w-[64%] shrink-0 snap-start sm:w-[44%] md:w-[34%]">
                  <ProductsCard
                    product={toStoreProduct(p)}
                    recommended={recommendedIds.has(p._id)}
                    isComparing={compare.some((c) => c.id === p._id)}
                    onToggleCompare={toggleCompare}
                    onQuickView={setQuickView}
                  />
                </div>
              ))}
            </div>

            {/* Desktop grid — unchanged */}
            <div className="mt-8 hidden grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {visible.map((p) => (
                <ProductsCard
                  key={p._id}
                  product={toStoreProduct(p)}
                  recommended={recommendedIds.has(p._id)}
                  isComparing={compare.some((c) => c.id === p._id)}
                  onToggleCompare={toggleCompare}
                  onQuickView={setQuickView}
                />
              ))}
            </div>
          </FadeUp>
        )}

        <QuickViewDialog product={quickView} onClose={() => setQuickView(null)} />
      </div>
    </section>
  );
}

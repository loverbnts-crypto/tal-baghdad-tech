import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { FadeUp } from "@/components/store/Section";
import { useCart } from "@/lib/cart";
import { useCompare } from "@/lib/compare";
import { formatIQD, type StoreProduct } from "@/lib/store-data";
import {
  PLACEHOLDER_IMAGE,
  storeStockStatus,
  toStoreProduct,
} from "@/lib/storefront";
import { cn } from "@/lib/utils";
import { useWishlist } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Scale,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import {
  useCallback,
  useMemo,
  useRef,
  type MouseEvent,
} from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Recommended (موصى به) — a small tidy slider of the devices that    */
/*  truly stand out: featured first, then the highest customer         */
/*  ratings. Cards are deliberately COMPACT (like the reference):      */
/*  «ننصح به» ribbon top-left, heart top-right, centred image, title,  */
/*  one spec line, price, and three small action buttons. The rail     */
/*  slides with the arrow buttons (and swipes on touch).               */
/* ------------------------------------------------------------------ */

function RecommendedCard({ product }: { product: StoreProduct }) {
  const { addToCart, openCart } = useCart();
  const { isInWishlist, toggle: toggleWishlist } = useWishlist();
  const { isComparing, toggle: toggleCompare } = useCompare();
  const navigate = useNavigate();
  const liked = isInWishlist(product.id);
  const comparing = isComparing(product.id);
  const outOfStock = storeStockStatus(product) === "out_of_stock";
  const specLine = product.specs.slice(0, 2).join(" · ");

  const handleAdd = (e: MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    addToCart(product);
    toast.success("تمت الإضافة إلى السلة", {
      description: product.name,
      action: { label: "عرض السلة", onClick: openCart },
    });
  };

  return (
    <div
      onClick={() => navigate(`/product/${product.id}`)}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-ink/8 bg-white p-2.5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-lift"
    >
      {/* Top row — «ننصح به» ribbon + heart */}
      <div className="flex items-start justify-between gap-1">
        <span className="inline-flex -rotate-6 items-center rounded-md bg-gradient-to-l from-orange-400 to-orange-600 px-2 py-0.5 text-[9px] font-black tracking-wide text-white shadow-brand">
          ننصح به
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product);
          }}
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
          onError={(e) => {
            const img = e.currentTarget;
            if (img.src !== PLACEHOLDER_IMAGE) img.src = PLACEHOLDER_IMAGE;
          }}
          className="aspect-[4/3] w-full object-contain p-1.5 transition-transform duration-500 group-hover:scale-105"
        />
        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
            <span className="rounded-full bg-brand px-2.5 py-0.5 text-[9px] font-bold text-white">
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

      {/* Three small actions — cart (outline) / compare (outline) / details (solid) */}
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
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleCompare(product);
          }}
          aria-pressed={comparing}
          aria-label={comparing ? "إزالة من المقارنة" : "أضف إلى المقارنة"}
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full border transition-all active:scale-95",
            comparing
              ? "border-gold bg-gold/15 text-gold-deep"
              : "border-brand/30 text-brand hover:bg-brand hover:text-white",
          )}
        >
          <Scale className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/product/${product.id}`);
          }}
          aria-label="عرض التفاصيل"
          className="flex h-8 flex-1 items-center justify-center rounded-full bg-brand text-white shadow-brand transition-all hover:bg-brand-deep active:scale-95"
        >
          <Eye className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function RecommendedCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-ink/5 bg-white p-2.5 shadow-soft">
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

export default function Recommended() {
  const data = useQuery(api.products.publicList);
  const railRef = useRef<HTMLDivElement | null>(null);

  const picks = useMemo(() => {
    const docs = (data?.products ?? []) as Doc<"products">[];
    const ranked = [...docs].sort((a, b) => {
      // Featured products (مميز) first…
      const fa = a.featured ? 1 : 0;
      const fb = b.featured ? 1 : 0;
      if (fa !== fb) return fb - fa;
      // …then highest rating, then most reviews as a tie-breaker.
      const ra = toStoreProduct(a).rating;
      const rb = toStoreProduct(b).rating;
      if (rb !== ra) return rb - ra;
      return (toStoreProduct(b).reviews ?? 0) - (toStoreProduct(a).reviews ?? 0);
    });
    return ranked.slice(0, 8).map(toStoreProduct);
  }, [data]);

  /** Slide the rail by one card. */
  const slide = useCallback((dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const step = card ? card.offsetWidth + 12 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }, []);

  // Hide the whole section when there are no products yet.
  if (data !== undefined && picks.length === 0) return null;

  return (
    <section id="recommended" className="scroll-mt-24 bg-mist py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Centered title — thin gold divider lines + small circle */}
        <FadeUp>
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <span className="h-px w-14 bg-gradient-to-l from-transparent via-gold/70 to-gold sm:w-24" />
            <span className="size-2 rotate-45 rounded-[2px] bg-gold shadow-gold" />
            <span className="h-px w-14 bg-gradient-to-r from-transparent via-gold/70 to-gold sm:w-24" />
          </div>
          <h2 className="font-display mt-4 flex items-center justify-center gap-2 text-center text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            <Sparkles className="size-5 text-gold" />
            موصى به
            <Sparkles className="size-5 text-gold" />
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm leading-relaxed text-ink/55">
            أجهزة نالت أعلى التقييمات من عملائنا — اختيارات مميزة بجودة أصلية
          </p>
        </FadeUp>

        {data === undefined ? (
          <div className="mt-8 flex gap-3 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="w-[64%] shrink-0 sm:w-[42%] md:w-[31%] lg:w-[24%] xl:w-[19.2%]">
                <RecommendedCardSkeleton />
              </div>
            ))}
          </div>
        ) : (
          /* Simple slider — snap rail + prev/next arrows on desktop */
          <FadeUp delay={0.08}>
            <div className="relative mt-8">
              <button
                type="button"
                onClick={() => slide(1)}
                aria-label="السابق"
                className="absolute -left-3 top-1/2 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/60 shadow-soft transition-all hover:border-gold hover:text-gold-deep active:scale-90 lg:flex"
              >
                <ChevronRight className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => slide(-1)}
                aria-label="التالي"
                className="absolute -right-3 top-1/2 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/60 shadow-soft transition-all hover:border-gold hover:text-gold-deep active:scale-90 lg:flex"
              >
                <ChevronLeft className="size-5" />
              </button>

              <div
                ref={railRef}
                className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
              >
                {picks.map((p) => (
                  <div
                    key={p.id}
                    data-card
                    className="w-[64%] shrink-0 snap-start sm:w-[42%] md:w-[31%] lg:w-[24%] xl:w-[19.2%]"
                  >
                    <RecommendedCard product={p} />
                  </div>
                ))}
              </div>
            </div>
          </FadeUp>
        )}
      </div>
    </section>
  );
}

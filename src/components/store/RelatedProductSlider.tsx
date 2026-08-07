import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  productMatchesRule,
  sortForRule,
  type SectionRule,
} from "@/lib/store-sections";
import { toStoreProduct } from "@/lib/storefront";
import { cn } from "@/lib/utils";
import useEmblaCarousel from "embla-carousel-react";
import { useQuery } from "convex/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useMemo } from "react";
import { FadeUp } from "./Section";
import { ProductCard, ProductCardSkeleton } from "./BrandGridSection";

/* ------------------------------------------------------------------ */
/*  RelatedProductSlider — the horizontal carousel that follows each   */
/*  homepage product section (like premium storefronts).               */
/*                                                                     */
/*  • RTL-native Embla carousel: swipe on touch, side arrows on        */
/*    desktop, smooth snap scrolling.                                  */
/*  • Reuses the exact same ProductCard as its section, so the rail    */
/*    matches the grid (badges, wishlist, price, hover motion).        */
/*  • Fully data-driven from the products table — hides when empty.    */
/* ------------------------------------------------------------------ */

export default function RelatedProductSlider({
  rule,
  title,
  icon,
  eyebrow = "شاهد أيضاً",
  count = 12,
  tone = "white",
}: {
  rule: SectionRule;
  title: string;
  icon?: string;
  eyebrow?: string;
  count?: number;
  tone?: "white" | "mist";
}) {
  const data = useQuery(api.products.publicList);
  const docs = useMemo(() => (data?.products ?? []) as Doc<"products">[], [data]);

  const products = useMemo(
    () =>
      sortForRule(rule, docs.filter((p) => productMatchesRule(rule, p))).slice(
        0,
        count,
      ),
    [docs, rule, count],
  );

  const [emblaRef, emblaApi] = useEmblaCarousel({
    direction: "rtl",
    align: "start",
    loop: false,
    skipSnaps: false,
  });

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const isLoading = data === undefined;
  if (!isLoading && products.length === 0) return null;

  return (
    <section className={cn("pb-16 sm:pb-20", tone === "mist" ? "bg-mist" : "bg-white")}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Compact header: icon + title on the start side, arrows on the end */}
        <FadeUp>
          <div className="mb-6 flex items-end justify-between gap-4">
            <div className="flex min-w-0 items-center gap-2.5">
              {icon && (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/12 text-lg ring-1 ring-gold/30">
                  {icon}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-wide text-gold-deep">
                  {eyebrow}
                </p>
                <h3 className="font-display truncate text-xl font-extrabold text-ink sm:text-2xl">
                  {title}
                </h3>
              </div>
            </div>

            {/* Arrows (RTL: "previous" renders on the right side) */}
            {!isLoading && products.length > 4 && (
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={scrollPrev}
                  aria-label="السابق"
                  className="flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/70 shadow-soft transition-all hover:border-brand hover:text-brand hover:shadow-brand active:scale-90"
                >
                  <ChevronRight className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={scrollNext}
                  aria-label="التالي"
                  className="flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/70 shadow-soft transition-all hover:border-brand hover:text-brand hover:shadow-brand active:scale-90"
                >
                  <ChevronLeft className="size-5" />
                </button>
              </div>
            )}
          </div>
        </FadeUp>

        {isLoading ? (
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="w-56 shrink-0 sm:w-60">
                <ProductCardSkeleton />
              </div>
            ))}
          </div>
        ) : (
          <div ref={emblaRef} className="-mx-1 overflow-hidden px-1 py-2">
            <div className="flex gap-4">
              {products.map((p) => (
                <div key={p._id} className="w-56 shrink-0 sm:w-60">
                  <ProductCard product={toStoreProduct(p)} isComparing={false} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

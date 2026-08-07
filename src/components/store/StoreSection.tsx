import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { toStoreProduct } from "@/lib/storefront";
import {
  categoryMatches,
  productBrand,
  sortBrands,
  sortForRule,
  type SectionRule,
  type StoreSectionConfig,
} from "@/lib/store-sections";
import { cn } from "@/lib/utils";
import useEmblaCarousel from "embla-carousel-react";
import { useQuery } from "convex/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CompactProductCard, CompactProductCardSkeleton } from "./CompactProductCard";
import { FadeUp, SectionHeading } from "./Section";

/* ------------------------------------------------------------------ */
/*  Shared data hook — one publicList subscription shared everywhere   */
/* ------------------------------------------------------------------ */

function useSectionData(rule: SectionRule, config: StoreSectionConfig) {
  const data = useQuery(api.products.publicList);
  const docs = useMemo(() => (data?.products ?? []) as Doc<"products">[], [data]);

  const matched = useMemo(() => {
    const byRule = docs.filter((p) => categoryMatches(rule, p.category));
    const ids = config.productIds;
    if (ids && ids.length > 0) {
      // Admin picked the exact products for this section.
      const picked = byRule.filter((p) => ids.includes(p._id));
      if (picked.length > 0) return picked;
    }
    return byRule;
  }, [docs, rule, config.productIds]);

  const allBrands = useMemo(() => {
    const set = new Set(matched.map(productBrand));
    return sortBrands([...set], rule.brands);
  }, [matched, rule.brands]);

  const brands = useMemo(
    () =>
      config.brands && config.brands.length > 0
        ? sortBrands(config.brands.filter((b) => allBrands.includes(b)), rule.brands)
        : allBrands,
    [config.brands, allBrands, rule.brands],
  );

  return { data, matched, brands, isLoading: data === undefined };
}

/* ------------------------------------------------------------------ */
/*  Section heading                                                    */
/* ------------------------------------------------------------------ */

function StoreHeading({
  config,
  rule,
  light,
}: {
  config: StoreSectionConfig;
  rule: SectionRule;
  light?: boolean;
}) {
  return (
    <SectionHeading
      eyebrow={config.eyebrow ?? rule.eyebrow}
      title={
        <>
          {config.title ?? rule.title}{" "}
          <span className="text-brand-gold-grad">منتجات أصلية</span>
        </>
      }
      light={light}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Grid section — brand tabs + compact product grid (5–6 per row)     */
/* ------------------------------------------------------------------ */

export function StoreGridSection({
  config,
  rule,
  tone = "white",
}: {
  config: StoreSectionConfig;
  rule: SectionRule;
  tone?: "white" | "mist";
}) {
  const { data, matched, brands, isLoading } = useSectionData(rule, config);
  const [activeBrand, setActiveBrand] = useState("الكل");

  useEffect(() => {
    if (activeBrand !== "الكل" && brands.length > 0 && !brands.includes(activeBrand)) {
      setActiveBrand("الكل");
    }
  }, [brands, activeBrand]);

  if (!config.enabled) return null;

  const visible = sortForRule(
    rule,
    matched.filter(
      (p) => activeBrand === "الكل" || productBrand(p) === activeBrand,
    ),
  ).slice(0, config.maxCount ?? 10);

  if (!isLoading && visible.length === 0) return null;

  return (
    <section className={cn("py-16 sm:py-20", tone === "mist" ? "bg-mist" : "bg-white")}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <StoreHeading config={config} rule={rule} />

        {/* Brand tabs — dynamic from the database */}
        {!isLoading && brands.length > 0 && (
          <FadeUp>
            <div className="no-scrollbar mb-8 flex items-center justify-start gap-2 overflow-x-auto pb-1 lg:justify-center">
              {["الكل", ...brands].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setActiveBrand(b)}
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
        )}

        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {Array.from({ length: 10 }).map((_, i) => (
              <CompactProductCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <FadeUp>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {visible.map((p) => (
                <CompactProductCard key={p._id} product={toStoreProduct(p)} />
              ))}
            </div>
          </FadeUp>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Horizontal rail — Embla carousel (RTL-native)                      */
/* ------------------------------------------------------------------ */

export function ProductRail({
  config,
  rule,
  tone = "mist",
}: {
  config: StoreSectionConfig;
  rule: SectionRule;
  tone?: "white" | "mist";
}) {
  const { matched, isLoading } = useSectionData(rule, config);
  const [emblaRef, emblaApi] = useEmblaCarousel({
    direction: "rtl",
    align: "start",
    loop: false,
    skipSnaps: false,
  });

  const products = useMemo(
    () => sortForRule(rule, matched).slice(0, config.railCount ?? 8),
    [rule, matched, config.railCount],
  );

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  if (!config.enabled) return null;
  if (!isLoading && products.length === 0) return null;

  return (
    <section className={cn("py-16 sm:py-20", tone === "mist" ? "bg-mist" : "bg-white")}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <SectionHeading
              eyebrow={config.eyebrow ?? rule.eyebrow}
              title={
                <>
                  {config.title ?? rule.title}{" "}
                  <span className="text-brand-gold-grad">منتجات أصلية</span>
                </>
              }
              align="start"
              className="mb-0"
            />
          </div>

          {/* Arrows */}
          {!isLoading && products.length > 4 && (
            <div className="flex shrink-0 items-center gap-2 pb-1">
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

        {isLoading ? (
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="w-56 shrink-0">
                <CompactProductCardSkeleton />
              </div>
            ))}
          </div>
        ) : (
          <div ref={emblaRef} className="-mx-1 overflow-hidden px-1 py-2">
            <div className="flex gap-4">
              {products.map((p) => (
                <div key={p._id} className="w-52 shrink-0 sm:w-56">
                  <CompactProductCard product={toStoreProduct(p)} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

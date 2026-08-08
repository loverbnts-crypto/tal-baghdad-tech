import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { FadeUp } from "@/components/store/Section";
import {
  ProductCard,
  ProductCardSkeleton,
} from "@/components/store/ProductCard";
import { toStoreProduct } from "@/lib/storefront";
import { useQuery } from "convex/react";
import { Sparkles } from "lucide-react";
import { useMemo } from "react";

/* ------------------------------------------------------------------ */
/*  Recommended (موصى به) — a curated horizontal rail of the devices   */
/*  that truly stand out: featured products first, then the highest    */
/*  customer ratings. Fully data-driven from `api.products.publicList` */
/*  so nothing is hardcoded and new top products appear automatically. */
/* ------------------------------------------------------------------ */

export default function Recommended() {
  const data = useQuery(api.products.publicList);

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

  // Hide the whole section when there are no products yet.
  if (data !== undefined && picks.length === 0) return null;

  return (
    <section id="recommended" className="scroll-mt-24 bg-mist py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Centered title — thin gold divider lines + small circle */}
        <FadeUp>
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <span className="h-px w-14 bg-gradient-to-l from-transparent via-gold/70 to-gold sm:w-24" />
            <span className="size-2 rotate-45 rounded-[2px] bg-gold shadow-gold" />
            <span className="h-px w-14 bg-gradient-to-r from-transparent via-gold/70 to-gold sm:w-24" />
          </div>
          <h2 className="font-display mt-4 flex items-center justify-center gap-2 text-center text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            <Sparkles className="size-6 text-gold" />
            موصى به
            <Sparkles className="size-6 text-gold" />
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm leading-relaxed text-ink/55">
            أجهزة نالت أعلى التقييمات من عملائنا — اختيارات مميزة بجودة أصلية وضمان رسمي
          </p>
        </FadeUp>

        {/* Horizontal rail — snap scroll on touch, hover cards on desktop */}
        {data === undefined ? (
          <div className="mt-10 flex gap-5 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="w-[72%] shrink-0 sm:w-[46%] lg:w-[24%]">
                <ProductCardSkeleton />
              </div>
            ))}
          </div>
        ) : (
          <FadeUp delay={0.08}>
            <div className="no-scrollbar -mx-4 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
              {picks.map((p) => (
                <div
                  key={p.id}
                  className="w-[72%] shrink-0 snap-start sm:w-[46%] lg:w-[24%]"
                >
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
          </FadeUp>
        )}
      </div>
    </section>
  );
}

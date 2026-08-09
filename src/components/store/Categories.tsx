import {
  STORE_CATEGORY_LINKS,
  useStoreCategoryCounts,
} from "@/lib/storefront";
import { ArrowLeft } from "lucide-react";
import { FadeUp, LineTitle } from "./Section";

/* ------------------------------------------------------------------ */
/*  The four canonical storefront categories — ALWAYS shown, even     */
/*  when the store has no products for them yet (the box appears      */
/*  with «قريباً» and fills up automatically once the admin adds      */
/*  matching products from لوحة التحكم).                              */
/*                                                                     */
/*  The canonical list lives in @/lib/storefront (STORE_CATEGORY_LINKS)\n/*  so the footer «الأقسام» column and any other menu stay in sync.   */
/* ------------------------------------------------------------------ */

export default function Categories() {
  const { counts, isLoading } = useStoreCategoryCounts();

  return (
    <section id="categories" className="bg-mist py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <LineTitle
          title="المنتجات"
          subtitle="أقسام متكاملة من أحدث الأجهزة والإكسسوارات الأصلية بضمان رسمي وأفضل سعر في السوق."
        />

        {isLoading ? (
          <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse flex h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-ink/5 bg-white p-5"
              >
                <span className="size-12 rounded-xl bg-ink/8" />
                <span className="h-3.5 w-20 rounded-full bg-ink/8" />
                <span className="h-2.5 w-12 rounded-full bg-ink/5" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {STORE_CATEGORY_LINKS.map((card, i) => {
              const count = counts.get(card.name) ?? 0;
              return (
                <FadeUp key={card.name} delay={i * 0.06}>
                  <a
                    href={card.href}
                    className="group relative flex h-full min-h-40 flex-col items-center gap-3 overflow-hidden rounded-2xl border border-ink/5 bg-white p-5 text-center shadow-soft transition-all duration-300 hover:-translate-y-1.5 hover:border-brand/40 hover:shadow-lift active:scale-[0.98]"
                  >
                    <span className="pointer-events-none absolute -top-10 left-1/2 h-20 w-20 -translate-x-1/2 rounded-full bg-brand/10 blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    {/* Gold top accent */}
                    <span className="bg-brand-gold-grad absolute inset-x-5 top-0 h-0.5 scale-x-0 transition-transform duration-300 group-hover:scale-x-100" />
                    <span className="relative flex size-12 items-center justify-center rounded-xl bg-brand/10 text-brand-deep ring-1 ring-transparent transition-all duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-brand-gold-grad group-hover:text-white group-hover:ring-gold/50 group-hover:shadow-brand-gold">
                      <card.icon
                        className="size-6 transition-transform duration-300 group-hover:scale-105"
                        strokeWidth={1.9}
                      />
                    </span>
                    <span>
                      <span className="font-display block text-sm font-bold text-ink sm:text-base">
                        {card.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-ink/45">
                        {count > 0 ? `${count} منتج` : "قريباً"}
                      </span>
                    </span>
                    <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-brand-deep opacity-0 transition-all duration-300 group-hover:opacity-100">
                      تسوق الآن <ArrowLeft className="size-3.5" />
                    </span>
                  </a>
                </FadeUp>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

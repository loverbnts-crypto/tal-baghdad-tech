import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { toStoreProduct, useStorefront } from "@/lib/storefront";
import { PackageSearch, SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { ProductCard, ProductCardSkeleton } from "./ProductCard";
import { FadeUp, SectionHeading } from "./Section";

export default function FeaturedProducts() {
  const data = useQuery(api.products.publicList);
  const isLoading = data === undefined;
  const { searchQuery } = useStorefront();
  const [active, setActive] = useState("الكل");

  const docs = data?.products ?? [];
  const tabs = useMemo(
    () => ["الكل", ...(data?.categories ?? []).map((c) => c.name)],
    [data],
  );

  const visibleDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = docs;
    if (active !== "الكل") list = list.filter((d) => d.category === active);
    if (q) {
      list = list.filter((d) =>
        `${d.nameAr} ${d.nameEn ?? ""} ${d.brand ?? ""} ${d.category ?? ""} ${d.sku ?? ""}`
          .toLowerCase()
          .includes(q),
      );
    }
    return list;
  }, [docs, active, searchQuery]);

  const products = useMemo(() => visibleDocs.map(toStoreProduct), [visibleDocs]);
  const searching = searchQuery.trim().length > 0;

  return (
    <section id="products" className="bg-white py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="الأكثر طلباً"
          title={
            <>
              منتجات <span className="text-brand-gold-grad">مميزة</span>
            </>
          }
          subtitle="تشكيلة منتقاة من أحدث الأجهزة الأصلية من الماركات العالمية — بضمان رسمي وأفضل الأسعار في السوق."
        />

        {/* Filter tabs — driven by the categories in the database */}
        {!isLoading && tabs.length > 1 && (
          <FadeUp>
            <div className="no-scrollbar mb-10 flex items-center justify-start gap-2 overflow-x-auto pb-1 sm:justify-center">
              {tabs.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setActive(f)}
                  className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-all duration-300 active:scale-95 ${
                    active === f
                      ? "bg-brand text-white shadow-brand"
                      : "border border-ink/10 bg-white text-ink/60 hover:border-brand/40 hover:text-brand-deep"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </FadeUp>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <FadeUp>
            <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-mist px-6 py-20 text-center">
              <span className="flex size-20 items-center justify-center rounded-full bg-brand/10">
                {searching ? (
                  <SearchX className="size-9 text-brand-deep" />
                ) : (
                  <PackageSearch className="size-9 text-brand-deep" />
                )}
              </span>
              <div>
                <p className="font-display text-xl font-extrabold text-ink">
                  {searching ? "لا توجد نتائج مطابقة" : "لا توجد منتجات بعد"}
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink/55">
                  {searching
                    ? "جرّب كلمة بحث مختلفة أو تصفح جميع الأقسام."
                    : "نعمل على إضافة أحدث الأجهزة — تفقد الصفحة قريباً أو تواصل معنا على واتساب."}
                </p>
              </div>
            </div>
          </FadeUp>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p, i) => (
              <FadeUp key={p.id} delay={(i % 4) * 0.08}>
                <ProductCard product={p} />
              </FadeUp>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

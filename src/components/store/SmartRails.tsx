import { api } from "@/convex/_generated/api";
import { type StoreProduct } from "@/lib/store-data";
import { toStoreProduct } from "@/lib/storefront";
import { useQuery } from "convex/react";
import { ProductCard } from "./ProductCard";
import { FadeUp, SectionHeading } from "./Section";

function Rail({
  eyebrow,
  title,
  subtitle,
  products,
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle: string;
  products: StoreProduct[];
}) {
  if (products.length === 0) return null;

  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow={eyebrow} title={title} subtitle={subtitle} />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p, i) => (
            <FadeUp key={p.id} delay={(i % 4) * 0.08}>
              <ProductCard product={p} />
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}

/** أحدث المنتجات — newest arrivals from Convex */
export function NewArrivalsRail() {
  const data = useQuery(api.cms.publicRails);
  const products = (data?.newest ?? []).map(toStoreProduct);
  return (
    <Rail
      eyebrow="وصل حديثاً"
      title={
        <>
          أحدث <span className="text-brand-grad">المنتجات</span>
        </>
      }
      subtitle="أحدث الأجهزة التي وصلت للمتجر — كن أول من يقتنيها."
      products={products}
    />
  );
}

/** الأكثر مبيعاً — top sellers from real order data */
export function BestSellersRail() {
  const data = useQuery(api.cms.publicRails);
  const products = (data?.bestSellers ?? []).map(toStoreProduct);
  return (
    <Rail
      eyebrow="اختيارات العملاء"
      title={
        <>
          الأكثر <span className="text-brand-grad">مبيعاً</span>
        </>
      }
      subtitle="المنتجات التي يثق بها عملاؤنا — محسوبة من الطلبات الفعلية."
      products={products}
    />
  );
}

/** العروض — discounted products */
export function OffersRail() {
  const data = useQuery(api.cms.publicRails);
  const products = (data?.offers ?? []).map(toStoreProduct);
  return (
    <Rail
      eyebrow="خصومات حصرية"
      title={
        <>
          عروض <span className="text-brand-grad">لا تفوّت</span>
        </>
      }
      subtitle="تخفيضات حقيقية على منتجات أصلية — لفترة محدودة."
      products={products}
    />
  );
}

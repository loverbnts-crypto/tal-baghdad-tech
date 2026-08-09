import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import CartDrawer from "@/components/store/CartDrawer";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import Navbar from "@/components/store/Navbar";
import { FadeUp } from "@/components/store/Section";
import { CartProvider } from "@/lib/cart";
import { CompareProvider, MAX_COMPARE, useCompare } from "@/lib/compare";
import { formatIQD, type StoreProduct } from "@/lib/store-data";
import {
  PLACEHOLDER_IMAGE,
  storeStockStatus,
  toStoreProduct,
} from "@/lib/storefront";
import { StorefrontProvider } from "@/lib/storefront";
import { cn } from "@/lib/utils";
import { WishlistProvider } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Plus,
  Scale,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";

/* ------------------------------------------------------------------ */
/*  Comparison table rows (DB-backed values only)                      */
/* ------------------------------------------------------------------ */

const COMPARE_ROWS: Array<{
  label: string;
  render: (p: StoreProduct) => React.ReactNode;
}> = [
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
      p.oldPrice && p.oldPrice > p.price ? (
        <span className="text-ink/40 line-through">{formatIQD(p.oldPrice)}</span>
      ) : (
        "—"
      ),
  },
  {
    label: "المواصفات",
    render: (p) =>
      p.specs.length > 0 ? (
        <ul className="space-y-1.5">
          {p.specs.slice(0, 5).map((s, i) => (
            <li
              key={i}
              className="flex items-start gap-1.5 text-xs leading-tight text-ink/70"
            >
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-gold" />
              <span className="line-clamp-2">{s}</span>
            </li>
          ))}
        </ul>
      ) : (
        "—"
      ),
  },
];

/* ------------------------------------------------------------------ */
/*  Picker card — compact row used to select devices for comparison    */
/* ------------------------------------------------------------------ */

function PickerCard({
  product,
  selected,
  onToggle,
}: {
  product: StoreProduct;
  selected: boolean;
  onToggle: () => void;
}) {
  const status = storeStockStatus(product);
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-ink/5 bg-white p-3 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:shadow-lift">
      <img
        src={product.image}
        alt={product.name}
        loading="lazy"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.src !== PLACEHOLDER_IMAGE) img.src = PLACEHOLDER_IMAGE;
        }}
        className="size-14 shrink-0 rounded-xl border border-ink/8 bg-gradient-to-br from-[#faf7f7] to-white object-contain p-1"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[10px] font-bold tracking-wide text-gold-deep">
          {product.brand || product.category}
        </p>
        <p className="font-display mt-0.5 truncate text-sm font-bold text-ink">
          {product.name}
        </p>
        <p className="font-display mt-0.5 text-sm font-black text-brand">
          {formatIQD(product.price)}
        </p>
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={selected}
        className={cn(
          "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all active:scale-95",
          selected
            ? "border border-gold/50 bg-gold/15 text-gold-deep"
            : "btn-shine bg-brand text-white shadow-brand hover:-translate-y-0.5 hover:bg-brand-deep",
        )}
      >
        {selected ? (
          <>
            <Check className="size-3.5" />
            في المقارنة
          </>
        ) : (
          <>
            <Plus className="size-3.5" />
            أضف
          </>
        )}
      </button>
    </div>
  );
}

function PickerCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-ink/5 bg-white p-3">
      <div className="flex items-center gap-3">
        <div className="size-14 rounded-xl bg-ink/8" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-14 rounded-full bg-ink/8" />
          <div className="h-4 w-3/4 rounded-full bg-ink/8" />
          <div className="h-4 w-20 rounded-full bg-brand/10" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function ComparePage() {
  return (
    <StorefrontProvider>
      <CartProvider>
        <WishlistProvider>
          <CompareProvider>
            <ComparePageContent />
          </CompareProvider>
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}

function ComparePageContent() {
  const navigate = useNavigate();
  const data = useQuery(api.products.publicList);
  const docs = useMemo(
    () => (data?.products ?? []) as Doc<"products">[],
    [data],
  );
  const { items, isComparing, toggle, clear } = useCompare();
  const [query, setQuery] = useState("");

  const products = useMemo(() => docs.map(toStoreProduct), [docs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.name, p.brand, p.category].some((v) =>
        (v ?? "").toLowerCase().includes(q),
      ),
    );
  }, [products, query]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="min-h-screen bg-white text-ink"
    >
      <Navbar />

      {/* pt-24 sm:pt-28 keeps the page title clear of the fixed navbar on
          every screen size (the navbar wraps taller on small phones). */}
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-24 sm:px-6 lg:px-8 sm:pt-28">
        {/* Header */}
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-wide text-gold-deep">
              <Scale className="size-3.5" />
              مكان المقارنة المخصص
            </div>
            <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              قارن بين الأجهزة بجانب بعضها
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/55">
              اختر حتى {MAX_COMPARE} أجهزة من قائمتنا الكاملة وقارن الأسعار
              والمواصفات والحالة في جدول واحد واضح.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-ink/10 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-all hover:border-brand/40 hover:text-brand-deep active:scale-95"
          >
            <ArrowRight className="size-4 transition-transform group-hover:-translate-x-0.5" />
            العودة للمتجر
          </button>
        </div>

        {/* Comparison table — the dedicated place itself */}
        <FadeUp delay={0.05}>
          <section className="mt-8 overflow-hidden rounded-3xl border border-ink/8 bg-white shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/5 bg-mist/50 px-5 py-4">
              <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-ink">
                <Scale className="size-4.5 text-gold" />
                جدول المقارنة
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                    items.length >= 2
                      ? "bg-emerald-600/10 text-emerald-700"
                      : "bg-brand/10 text-brand-deep",
                  )}
                >
                  {items.length} / {MAX_COMPARE}
                </span>
              </h2>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={clear}
                  className="flex items-center gap-1.5 rounded-full border border-ink/10 px-3 py-1.5 text-xs font-bold text-ink/55 transition-all hover:border-brand/40 hover:text-brand active:scale-95"
                >
                  <Trash2 className="size-3.5" />
                  مسح الكل
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-brand/10 text-brand-deep">
                  <Scale className="size-7" />
                </span>
                <p className="font-display text-lg font-bold text-ink">
                  لم تختر أي جهاز بعد
                </p>
                <p className="max-w-sm text-sm leading-relaxed text-ink/55">
                  اختر جهازين أو أكثر من القائمة بالأسفل وسيظهران هنا جنباً
                  إلى جنب للمقارنة.
                </p>
              </div>
            ) : (
              <div className="max-h-[62vh] overflow-auto">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] border-collapse text-sm">
                    <thead>
                      <tr>
                        <th className="sticky top-0 z-10 w-32 border-b border-ink/8 bg-white p-3 text-start align-top text-xs font-bold text-ink/55">
                          المواصفة
                        </th>
                        {items.map((p) => (
                          <th
                            key={p.id}
                            className="sticky top-0 z-10 border-b border-ink/8 bg-white p-3 align-top"
                          >
                            <div className="relative mx-auto w-28 overflow-hidden rounded-xl border border-ink/8 bg-white shadow-soft">
                              <img
                                src={p.image}
                                alt={p.name}
                                loading="lazy"
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  if (img.src !== PLACEHOLDER_IMAGE)
                                    img.src = PLACEHOLDER_IMAGE;
                                }}
                                className="aspect-square w-full object-contain p-1"
                              />
                              <button
                                type="button"
                                onClick={() => toggle(p)}
                                aria-label="إزالة من المقارنة"
                                className="absolute top-1 right-1 flex size-5 cursor-pointer items-center justify-center rounded-full bg-white/90 text-ink/60 shadow-soft transition-colors hover:text-brand"
                              >
                                <X className="size-3" />
                              </button>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARE_ROWS.map((row) => (
                        <tr key={row.label}>
                          <td className="border-b border-ink/5 bg-mist/40 p-3 align-top text-xs font-bold text-ink/55">
                            {row.label}
                          </td>
                          {items.map((p) => (
                            <td
                              key={p.id}
                              className="border-b border-ink/5 p-3 align-top text-xs text-ink/80"
                            >
                              {row.render(p)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </FadeUp>

        {/* Picker — search + all products */}
        <FadeUp delay={0.1}>
          <section className="mt-10">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">
                  اختر الأجهزة للمقارنة
                </h2>
                <p className="mt-1 text-sm text-ink/55">
                  كل منتجات المتجر — ابحث أو تصفح ثم اضغط «أضف».
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/40" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو الماركة أو الفئة…"
                  className="h-11 w-full rounded-full border border-ink/10 bg-white pr-10 pl-4 text-sm text-ink shadow-soft outline-none transition-colors placeholder:text-ink/35 focus:border-gold/50 focus:ring-2 focus:ring-gold/15"
                />
              </div>
            </div>

            {data === undefined ? (
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <PickerCardSkeleton key={i} />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-ink/15 bg-mist/60 px-6 py-14 text-center">
                <Search className="size-8 text-ink/30" />
                <p className="font-display mt-3 text-base font-bold text-ink">
                  لا توجد نتائج مطابقة
                </p>
                <p className="mt-1 text-sm text-ink/55">
                  جرّب كلمة بحث مختلفة أو تصفح كل المنتجات.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filtered.map((p) => (
                  <PickerCard
                    key={p.id}
                    product={p}
                    selected={isComparing(p.id)}
                    onToggle={() => toggle(p)}
                  />
                ))}
              </div>
            )}
          </section>
        </FadeUp>
      </main>

      <Footer />
      <CartDrawer />
      <FloatingWhatsApp />
    </motion.div>
  );
}

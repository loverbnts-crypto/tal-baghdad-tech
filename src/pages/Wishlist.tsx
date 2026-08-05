import { ProductCard, ProductCardSkeleton } from "@/components/store/ProductCard";
import { CartProvider } from "@/lib/cart";
import { toStoreProduct } from "@/lib/storefront";
import { WishlistProvider, useWishlist } from "@/lib/wishlist";
import { motion } from "framer-motion";
import { ArrowRight, Heart, ShoppingBag, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router";

function WishlistContent() {
  const { items, count, isLoading } = useWishlist();
  const navigate = useNavigate();

  const products = useMemo(
    () => items.map((i) => toStoreProduct(i.product)),
    [items],
  );

  return (
    <div className="min-h-screen bg-white text-ink">
      {/* Sticky header */}
      <header className="sticky top-0 z-40 border-b border-ink/5 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="group flex items-center gap-2 rounded-full border border-ink/10 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-all hover:border-brand/40 hover:text-brand-deep active:scale-95"
          >
            <ArrowRight className="size-4 transition-transform group-hover:-translate-x-0.5" />
            العودة للمتجر
          </button>
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-full bg-brand/10 text-brand-deep">
              <Heart className="size-5 fill-brand text-brand" />
            </span>
            <div className="leading-tight">
              <p className="font-display text-lg font-extrabold text-ink">المفضلة</p>
              <p className="text-[11px] font-medium text-ink/50">
                {count > 0 ? `${count} منتج محفوظ` : "لا توجد منتجات بعد"}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Hero strip — red → gold */}
      <div className="bg-brand-gold-grad">
        <div className="mx-auto max-w-7xl px-4 py-10 text-center sm:px-6 sm:py-14 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur">
              <Sparkles className="size-7" />
            </span>
            <h1 className="font-display mt-4 text-2xl font-black text-white sm:text-3xl">
              منتجاتك المفضلة بانتظارك
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-white/85">
              تُحفظ المفضلة على حسابك وتبقى متزامنة على جميع أجهزتك — أضف ما يعجبك وارجع إليه متى شئت.
            </p>
          </motion.div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col items-center justify-center gap-5 rounded-3xl border border-dashed border-ink/15 bg-mist px-6 py-20 text-center"
          >
            <span className="flex size-20 items-center justify-center rounded-full bg-brand/10">
              <Heart className="size-9 text-brand-deep" />
            </span>
            <div>
              <p className="font-display text-xl font-extrabold text-ink">
                مفضلتك فارغة حالياً
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink/55">
                اضغط على أيقونة القلب <Heart className="inline size-4 fill-brand text-brand" /> أعلى أي صورة منتج
                لحفظه هنا، أو تصفح أحدث الأجهزة في المتجر.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="btn-shine flex items-center gap-2 rounded-full bg-brand px-7 py-3 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-95"
            >
              <ShoppingBag className="size-4" />
              تصفح المنتجات
            </button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p, i) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: (i % 4) * 0.06 }}
              >
                <ProductCard product={p} />
              </motion.div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function WishlistPage() {
  return (
    <CartProvider>
      <WishlistProvider>
        <WishlistContent />
      </WishlistProvider>
    </CartProvider>
  );
}

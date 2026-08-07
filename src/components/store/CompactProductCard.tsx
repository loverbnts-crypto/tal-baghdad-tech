import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { formatIQD, type StoreProduct } from "@/lib/store-data";
import { storeStockStatus } from "@/lib/storefront";
import { useWishlist } from "@/lib/wishlist";
import { Eye, Heart, ShoppingCart, Star } from "lucide-react";
import { useCallback, type MouseEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

/**
 * Compact product card for the storefront sections (5–6 per row on
 * desktop). Shows: optional "ننصح به" badge, image, name, top 4 specs,
 * price (current + old) and three actions: add to cart / wishlist / details.
 */
export function CompactProductCard({ product }: { product: StoreProduct }) {
  const { addToCart, openCart } = useCart();
  const { isInWishlist, toggle } = useWishlist();
  const navigate = useNavigate();
  const liked = isInWishlist(product.id);

  const status = storeStockStatus(product);
  const outOfStock = status === "out_of_stock";

  const openDetails = useCallback(() => navigate(`/product/${product.id}`), [
    navigate,
    product.id,
  ]);

  const handleAdd = (e: MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    addToCart(product);
    toast.success("تمت الإضافة إلى السلة", {
      description: product.name,
      action: { label: "عرض السلة", onClick: openCart },
    });
  };
  const handleHeart = (e: MouseEvent) => {
    e.stopPropagation();
    toggle(product);
  };

  const specs = product.specs.slice(0, 4);
  const recommended = product.badge === "مميز";
  const isUsed = product.condition && product.condition !== "جديد";

  return (
    <div
      onClick={openDetails}
      className={cn(
        "group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-ink/8 bg-white shadow-soft transition-all duration-300",
        "hover:-translate-y-1.5 hover:border-brand/30 hover:shadow-lift",
      )}
    >
      {/* Image */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#faf7f7] to-white">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/5 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {recommended && (
          <span className="bg-gold-grad absolute top-2 right-2 rounded-full px-2.5 py-1 text-[10px] font-black text-white shadow-gold">
            ننصح به
          </span>
        )}
        {product.oldPrice && product.oldPrice > product.price && (
          <span className="absolute bottom-2 left-2 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white shadow-brand">
            وفّر {formatIQD(product.oldPrice - product.price)}
          </span>
        )}
        {isUsed && (
          <span className="absolute top-2 left-2 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-bold text-white shadow-soft backdrop-blur">
            {product.condition}
          </span>
        )}
        {outOfStock && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
            <span className="rounded-full bg-brand px-3 py-1 text-[11px] font-bold text-white shadow-brand">
              نفذت الكمية
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand-deep">
            {product.category}
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-ink/55">
            <Star className="size-3 fill-gold text-gold" />
            {product.rating}
          </span>
        </div>

        <h3 className="font-display mt-2 line-clamp-2 text-[13px] font-bold leading-snug text-ink transition-colors group-hover:text-brand-deep">
          {product.name}
        </h3>

        {/* Top 4 specs */}
        {specs.length > 0 && (
          <ul className="mt-2 space-y-1">
            {specs.map((spec, i) => (
              <li
                key={i}
                className="flex items-center gap-1.5 text-[11px] leading-tight text-ink/60"
              >
                <span className="size-1 shrink-0 rounded-full bg-gold" />
                <span className="line-clamp-1">{spec}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Price */}
        <div className="mt-auto flex items-end gap-1.5 pt-2.5">
          <span className="font-display text-lg font-black tracking-tight text-brand">
            {formatIQD(product.price)}
          </span>
          {product.oldPrice && (
            <span className="mb-0.5 text-[11px] text-ink/35 line-through">
              {formatIQD(product.oldPrice)}
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="mt-3 flex gap-1.5">
          <button
            type="button"
            onClick={handleAdd}
            disabled={outOfStock}
            aria-label="أضف إلى السلة"
            className={cn(
              "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all active:scale-95",
              outOfStock
                ? "bg-ink/10 text-ink/40"
                : "btn-shine bg-brand text-white shadow-brand hover:-translate-y-0.5 hover:bg-brand-deep",
            )}
          >
            <ShoppingCart className="size-3.5" />
            {outOfStock ? "غير متوفر" : "أضف للسلة"}
          </button>
          <button
            type="button"
            onClick={handleHeart}
            aria-label={liked ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
            aria-pressed={liked}
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full border transition-all hover:scale-105 active:scale-90",
              liked
                ? "border-brand/30 bg-brand/10 text-brand"
                : "border-ink/10 bg-white text-ink/60 hover:border-brand/40 hover:text-brand",
            )}
          >
            <Heart className={cn("size-3.5", liked && "fill-brand")} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openDetails();
            }}
            aria-label="عرض التفاصيل"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/60 transition-all hover:scale-105 hover:border-brand/40 hover:text-brand active:scale-90"
          >
            <Eye className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Skeleton while products stream in. */
export function CompactProductCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-ink/5 bg-white shadow-soft">
      <div className="aspect-square w-full bg-gradient-to-br from-[#f6f2f2] to-[#fafafa]" />
      <div className="space-y-2.5 p-3.5">
        <div className="flex items-center justify-between">
          <div className="h-4 w-16 rounded-full bg-ink/8" />
          <div className="h-3 w-8 rounded-full bg-ink/8" />
        </div>
        <div className="h-4 w-4/5 rounded-full bg-ink/8" />
        <div className="h-3 w-full rounded-full bg-ink/5" />
        <div className="h-3 w-3/4 rounded-full bg-ink/5" />
        <div className="h-6 w-1/3 rounded-full bg-brand/10" />
        <div className="flex gap-1.5 pt-1">
          <div className="h-9 flex-1 rounded-full bg-ink/5" />
          <div className="size-9 rounded-full bg-ink/5" />
          <div className="size-9 rounded-full bg-ink/5" />
        </div>
      </div>
    </div>
  );
}

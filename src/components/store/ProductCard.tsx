import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import {
  formatIQD,
  monthlyPayment,
  type StoreProduct,
} from "@/lib/store-data";
import { storeStockStatus } from "@/lib/storefront";
import { useWishlist } from "@/lib/wishlist";
import { Eye, Heart, ShoppingCart, Star } from "lucide-react";
import { useCallback, type MouseEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

/**
 * The store's single product card, used everywhere products are listed
 * (featured grid, smart rails, wishlist page, related products). It contains
 * exactly ONE wishlist button — a white circular floating heart pinned to the
 * TOP-RIGHT corner of the product image:
 *
 *   • 42px × 42px, absolute positioned, z-index above the image
 *   • 12px margin from the top and right edges (top-3 / right-3)
 *   • white circle with a soft shadow
 *   • red + filled when the product is saved, outline when it is not
 *
 * "عرض التفاصيل" and clicking the card open the product's full page
 * (/product/:id) unless an explicit onView / onCardClick handler is given.
 */
export function ProductCard({
  product,
  onView,
  onCardClick,
}: {
  product: StoreProduct;
  /** Optional: override the default "open the product page" action. */
  onView?: (p: StoreProduct) => void;
  /** Optional: override the default "open the product page" card click. */
  onCardClick?: (p: StoreProduct) => void;
}) {
  const { addToCart, openCart } = useCart();
  const { isInWishlist, toggle } = useWishlist();
  const navigate = useNavigate();
  const liked = isInWishlist(product.id);

  const status = storeStockStatus(product);
  const outOfStock = status === "out_of_stock";
  const lowStock = status === "low_stock";
  const isUsed = product.condition && product.condition !== "جديد";

  const openDetails = useCallback(
    (p: StoreProduct) => navigate(`/product/${p.id}`),
    [navigate],
  );
  const view = onView ?? openDetails;
  const cardClick = onCardClick ?? openDetails;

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

  const handleView = (e: MouseEvent) => {
    e.stopPropagation();
    view(product);
  };

  return (
    <div
      onClick={() => cardClick(product)}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-3xl border border-ink/8 bg-white shadow-soft transition-all duration-300 hover:-translate-y-2 hover:border-brand/30 hover:shadow-lift",
        "cursor-pointer",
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
        {/* Soft sheen on hover */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/5 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        {product.badge && (
          <span className="absolute top-3 left-3 rounded-full bg-brand px-3 py-1 text-[11px] font-bold text-white shadow-brand">
            {product.badge}
          </span>
        )}
        {isUsed && (
          <span className="absolute bottom-3 right-3 rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-bold text-white shadow-soft backdrop-blur">
            {product.condition}
          </span>
        )}
        {product.oldPrice && product.oldPrice > product.price && (
          <span className="absolute bottom-3 left-3 rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
            وفّر {formatIQD(product.oldPrice - product.price)}
          </span>
        )}

        {/* Out of stock overlay */}
        {outOfStock && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
            <span className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-white shadow-brand">
              نفذت الكمية
            </span>
          </div>
        )}

        {/* Wishlist — the single heart, top-right corner of the image */}
        <button
          type="button"
          onClick={handleHeart}
          aria-label={liked ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
          aria-pressed={liked}
          className={cn(
            "absolute top-3 right-3 z-20 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white shadow-soft ring-1 ring-ink/10 transition-all duration-300 hover:scale-110 hover:shadow-lift active:scale-90",
            liked ? "text-brand" : "text-ink/70 hover:text-brand",
          )}
        >
          <Heart
            className={cn(
              "h-[18px] w-[18px] transition-all duration-300",
              liked && "scale-110 fill-brand",
            )}
          />
        </button>

        {/* Quick actions on hover */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex translate-y-full items-center justify-center gap-2 p-3 transition-transform duration-300 group-hover:translate-y-0">
          <button
            type="button"
            onClick={handleAdd}
            disabled={outOfStock}
            className={
              outOfStock
                ? "flex flex-1 items-center justify-center gap-2 rounded-full bg-ink/10 py-2.5 text-sm font-bold text-ink/40"
                : "btn-shine flex flex-1 items-center justify-center gap-2 rounded-full bg-brand py-2.5 text-sm font-bold text-white shadow-brand transition-transform active:scale-95"
            }
          >
            <ShoppingCart className="size-4" />
            {outOfStock ? "غير متوفر" : "أضف إلى السلة"}
          </button>
          <button
            type="button"
            onClick={handleView}
            aria-label="عرض التفاصيل"
            className="flex size-10 items-center justify-center rounded-full border border-white/60 bg-white/90 text-ink backdrop-blur transition-all hover:bg-white active:scale-90"
          >
            <Eye className="size-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center justify-between gap-1.5">
          <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-deep">
            {product.category}
          </span>
          <span className="flex items-center gap-1 text-xs font-semibold text-ink/60">
            <Star className="size-3.5 fill-gold text-gold" />
            {product.rating}
            <span className="text-ink/35">({product.reviews})</span>
          </span>
        </div>

        <h3 className="font-display mt-3 text-base font-bold leading-snug text-ink transition-colors group-hover:text-brand-deep">
          {product.name}
        </h3>

        {/* Price — red, old price crossed */}
        <div className="mt-3 flex items-end gap-2">
          <span className="font-display text-2xl font-black tracking-tight text-brand">
            {formatIQD(product.price)}
          </span>
          {product.oldPrice && (
            <span className="mb-0.5 text-sm text-ink/35 line-through">
              {formatIQD(product.oldPrice)}
            </span>
          )}
        </div>
        <div className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold-deep">
          <span className="size-1 rounded-full bg-gold" />
          قسط شهري من {formatIQD(monthlyPayment(product.price))}
        </div>
        {lowStock && (
          <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-[11px] font-semibold text-brand-deep">
            <span className="size-1 rounded-full bg-brand" />
            كمية محدودة — تبقى {product.stockQuantity ?? 0} فقط
          </p>
        )}

        <div className="mt-auto flex gap-2 pt-5">
          <button
            type="button"
            onClick={handleAdd}
            disabled={outOfStock}
            className={
              outOfStock
                ? "flex flex-1 items-center justify-center gap-2 rounded-full bg-ink/10 py-2.5 text-sm font-semibold text-ink/40"
                : "flex flex-1 items-center justify-center gap-2 rounded-full bg-brand py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-brand active:scale-[0.97]"
            }
          >
            <ShoppingCart className="size-4" />
            {outOfStock ? "نفذت الكمية" : "أضف إلى السلة"}
          </button>
          <button
            type="button"
            onClick={handleView}
            className="flex items-center justify-center rounded-full border-2 border-brand/30 px-4 py-2.5 text-sm font-semibold text-brand transition-all hover:border-brand hover:bg-brand hover:text-white active:scale-[0.97]"
          >
            عرض التفاصيل
          </button>
        </div>
      </div>
    </div>
  );
}

/** Branded placeholder while products stream in. */
export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-3xl border border-ink/5 bg-white shadow-soft">
      <div className="aspect-square w-full bg-gradient-to-br from-[#f6f2f2] to-[#fafafa]" />
      <div className="space-y-3 p-5 sm:p-6">
        <div className="h-4 w-24 rounded-full bg-ink/8" />
        <div className="h-5 w-4/5 rounded-full bg-ink/8" />
        <div className="h-6 w-1/3 rounded-full bg-brand/10" />
        <div className="h-10 w-full rounded-full bg-ink/5" />
      </div>
    </div>
  );
}

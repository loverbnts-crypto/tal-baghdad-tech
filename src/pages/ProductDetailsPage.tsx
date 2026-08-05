import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import CartDrawer from "@/components/store/CartDrawer";
import { ProductCard } from "@/components/store/ProductCard";
import { FadeUp } from "@/components/store/Section";
import { CartProvider, useCart } from "@/lib/cart";
import { discountPercent } from "@/lib/product-utils";
import {
  CONTACT,
  formatIQD,
  monthlyPayment,
  TESTIMONIALS,
  type StoreProduct,
  waLink,
} from "@/lib/store-data";
import { storeStockStatus, toStoreProduct } from "@/lib/storefront";
import { cn } from "@/lib/utils";
import { WishlistProvider, useWishlist } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Camera,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Cpu,
  Gauge,
  Headset,
  Heart,
  Landmark,
  Loader2,
  Minus,
  PackageSearch,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Truck,
  Wifi,
  Zap,
  ZoomIn,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Small building blocks                                             */
/* ------------------------------------------------------------------ */

function RatingStars({ rating, size = "size-4" }: { rating: number; size?: string }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`التقييم ${rating} من 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn(
            size,
            i < Math.round(rating) ? "fill-gold text-gold" : "fill-ink/10 text-ink/10",
          )}
        />
      ))}
    </div>
  );
}

function AvailabilityBadge({ product }: { product: StoreProduct }) {
  const status = storeStockStatus(product);
  if (status === "out_of_stock") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand ring-1 ring-brand/20">
        <span className="size-1.5 rounded-full bg-brand" />
        نفذت الكمية — سنوافيكم فور توفره
      </span>
    );
  }
  if (status === "low_stock") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-xs font-bold text-gold-deep ring-1 ring-gold/30">
        <span className="size-1.5 rounded-full bg-gold" />
        كمية محدودة — تبقى {product.stockQuantity} فقط
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/10 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-600/20">
      <span className="size-1.5 rounded-full bg-emerald-600" />
      متوفر في المخزون
    </span>
  );
}

function Fact({ icon: Icon, label }: { icon: typeof Truck; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-ink/5 bg-mist px-2 py-3 text-center">
      <Icon className="size-4.5 text-brand-deep" />
      <span className="text-[10.5px] font-semibold leading-tight text-ink/60">{label}</span>
    </div>
  );
}

/**
 * A product-information card. Rendered WITHOUT a scroll-triggered animation so
 * the content is always visible (never stuck at opacity 0).
 */
function InfoSection({
  icon: Icon,
  eyebrow,
  title,
  children,
}: {
  icon: typeof Truck;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-ink/8 bg-white p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand-deep">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-wide text-gold-deep">{eyebrow}</p>
          <h3 className="font-display text-lg font-extrabold leading-tight text-ink sm:text-xl">
            {title}
          </h3>
        </div>
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Image gallery — zoom (desktop) + swipeable snap (mobile)           */
/* ------------------------------------------------------------------ */

function ImageGallery({
  images,
  active,
  onSelect,
  badge,
  savingsLabel,
  outOfStock,
}: {
  images: string[];
  active: number;
  onSelect: (i: number) => void;
  badge?: string;
  savingsLabel?: string;
  outOfStock: boolean;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

  const handleScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const idx = Math.round(Math.abs(el.scrollLeft) / Math.max(el.clientWidth, 1));
    const clamped = Math.min(Math.max(idx, 0), images.length - 1);
    if (clamped !== active) onSelect(clamped);
  }, [images.length, active, onSelect]);

  const goTo = (i: number) => {
    onSelect(i);
    const el = trackRef.current;
    if (!el) return;
    const slide = el.querySelector<HTMLElement>(`[data-slide="${i}"]`);
    slide?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  const badgeChips = (
    <>
      {badge && (
        <span className="absolute top-4 right-4 z-10 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white shadow-brand">
          {badge}
        </span>
      )}
      {savingsLabel && (
        <span className="absolute top-4 left-4 z-10 rounded-full bg-ink/85 px-3 py-1 text-xs font-bold text-white backdrop-blur">
          {savingsLabel}
        </span>
      )}
    </>
  );

  return (
    <div>
      {/* Mobile — swipeable snap gallery */}
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="no-scrollbar relative flex snap-x snap-mandatory overflow-x-auto rounded-3xl border border-ink/8 lg:hidden"
      >
        {images.map((src, i) => (
          <div key={i} data-slide={i} className="w-full shrink-0 snap-center">
            <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-[#faf7f7] to-white">
              <img src={src} alt={`صورة المنتج ${i + 1}`} loading="lazy" className="size-full object-cover" />
              {i === active && badgeChips}
              {outOfStock && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 backdrop-blur-[2px]">
                  <span className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-white shadow-brand">
                    نفذت الكمية
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop — single image with hover zoom */}
      <div
        className="relative hidden aspect-square cursor-zoom-in overflow-hidden rounded-3xl border border-ink/8 bg-gradient-to-br from-[#faf7f7] to-white lg:block"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({
            x: ((e.clientX - r.left) / r.width) * 100,
            y: ((e.clientY - r.top) / r.height) * 100,
          });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        <img
          src={images[active]}
          alt="صورة المنتج الرئيسية"
          className="size-full object-cover transition-transform duration-300 ease-out will-change-transform"
          style={{
            transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "50% 50%",
            transform: zoom ? "scale(1.75)" : "scale(1)",
          }}
        />
        {badgeChips}
        {outOfStock && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 backdrop-blur-[2px]">
            <span className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-white shadow-brand">
              نفذت الكمية
            </span>
          </div>
        )}
        <span className="pointer-events-none absolute bottom-4 left-4 z-10 flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-ink/60 shadow-soft backdrop-blur">
          <ZoomIn className="size-3.5" />
          مرّر الماوس للتقريب
        </span>
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`عرض الصورة ${i + 1}`}
              className={cn(
                "relative size-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all duration-300 sm:size-20",
                i === active
                  ? "border-brand shadow-brand ring-2 ring-brand/20"
                  : "border-ink/10 opacity-70 hover:opacity-100",
              )}
            >
              <img src={src} alt={`صورة مصغرة ${i + 1}`} loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Purchase panel — the sticky buy box                                */
/* ------------------------------------------------------------------ */

function PurchasePanel({
  product,
  doc,
  qty,
  setQty,
  onAdd,
  onToggleWishlist,
  liked,
  onShare,
}: {
  product: StoreProduct;
  doc: Doc<"products">;
  qty: number;
  setQty: (q: number) => void;
  onAdd: () => void;
  onToggleWishlist: () => void;
  liked: boolean;
  onShare: () => void;
}) {
  const status = storeStockStatus(product);
  const outOfStock = status === "out_of_stock";
  const maxQty = product.stockQuantity && product.stockQuantity > 0 ? product.stockQuantity : 99;
  const discount = discountPercent(doc.price, doc.oldPrice);
  const savings = doc.oldPrice && doc.oldPrice > doc.price ? doc.oldPrice - doc.price : 0;

  return (
    <div className="rounded-3xl border border-ink/8 bg-white p-6 shadow-soft sm:p-8">
      {/* chips */}
      <div className="flex flex-wrap items-center gap-2">
        {doc.category && (
          <span className="rounded-full bg-brand/10 px-3 py-1 text-[11px] font-bold text-brand-deep">
            {doc.category}
          </span>
        )}
        {doc.brand && (
          <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-bold text-gold-deep">
            {doc.brand}
          </span>
        )}
        {discount > 0 && (
          <span className="rounded-full bg-emerald-600/10 px-3 py-1 text-[11px] font-bold text-emerald-700">
            خصم {discount}%
          </span>
        )}
      </div>

      <h1 className="font-display mt-4 text-2xl font-black leading-snug text-ink sm:text-3xl">
        {product.name}
      </h1>
      {doc.nameEn && (
        <p dir="ltr" className="mt-1 block text-right text-sm font-medium text-ink/45">
          {doc.nameEn}
        </p>
      )}
      {doc.sku && (
        <p className="mt-2 text-[11px] text-ink/40">
          رمز المنتج: <span dir="ltr" className="font-semibold text-ink/60">{doc.sku}</span>
        </p>
      )}

      {/* rating */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <RatingStars rating={product.rating} />
        <span className="text-sm font-bold text-ink">{product.rating}</span>
        <span className="text-xs text-ink/45">({product.reviews} تقييم)</span>
      </div>

      {/* price */}
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <span className="font-display text-4xl font-black tracking-tight text-brand">
          {formatIQD(product.price)}
        </span>
        {doc.oldPrice && doc.oldPrice > doc.price && (
          <>
            <span className="mb-1 text-lg font-medium text-ink/35 line-through">
              {formatIQD(doc.oldPrice)}
            </span>
            {savings > 0 && (
              <span className="mb-1.5 rounded-full bg-emerald-600/10 px-3 py-1 text-xs font-bold text-emerald-700">
                وفّر {formatIQD(savings)}
              </span>
            )}
          </>
        )}
      </div>

      {/* availability + installment */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <AvailabilityBadge product={product} />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-bold text-gold-deep">
          <span className="size-1.5 rounded-full bg-gold" />
          قسط شهري يبدأ من {formatIQD(monthlyPayment(product.price))}
        </span>
      </div>

      {/* quick facts */}
      <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Fact icon={ShieldCheck} label="ضمان رسمي" />
        <Fact icon={Truck} label="توصيل 24 ساعة" />
        <Fact icon={Banknote} label="الدفع عند الاستلام" />
        <Fact icon={BadgeCheck} label="منتج أصلي 100%" />
      </div>

      {/* qty + add */}
      <div className="mt-7 flex items-center gap-3">
        <div
          className={cn(
            "flex shrink-0 items-center rounded-full border border-ink/10 bg-mist",
            outOfStock && "opacity-50",
          )}
        >
          <button
            type="button"
            onClick={() => setQty(Math.max(1, qty - 1))}
            disabled={outOfStock}
            aria-label="إنقاص الكمية"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full text-ink/70 transition-colors hover:text-brand-deep disabled:pointer-events-none"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-9 text-center font-bold text-ink">{qty}</span>
          <button
            type="button"
            onClick={() => setQty(Math.min(maxQty, qty + 1))}
            disabled={outOfStock}
            aria-label="زيادة الكمية"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full text-ink/70 transition-colors hover:text-brand-deep disabled:pointer-events-none"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={onAdd}
          disabled={outOfStock}
          className={cn(
            "btn-shine flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-base font-bold transition-all active:scale-[0.97]",
            outOfStock
              ? "cursor-not-allowed bg-ink/10 text-ink/40"
              : "bg-brand text-white shadow-brand hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift",
          )}
        >
          <ShoppingCart className="size-5" />
          {outOfStock ? "نفذت الكمية" : "أضف إلى السلة"}
        </button>
      </div>

      {/* wishlist + share */}
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={onToggleWishlist}
          aria-pressed={liked}
          className={cn(
            "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border-2 py-3 text-sm font-bold transition-all active:scale-[0.97]",
            liked
              ? "border-brand bg-brand/10 text-brand"
              : "border-ink/15 text-ink/70 hover:border-brand/50 hover:text-brand",
          )}
        >
          <Heart className={cn("size-4.5", liked && "fill-brand")} />
          {liked ? "محفوظ في المفضلة" : "أضف إلى المفضلة"}
        </button>
        <button
          type="button"
          onClick={onShare}
          aria-label="مشاركة المنتج"
          className="flex size-[46px] shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-ink/15 text-ink/60 transition-all hover:border-gold hover:text-gold-deep active:scale-90"
        >
          <Share2 className="size-4.5" />
        </button>
      </div>

      {/* shipping / payment mini */}
      <div className="mt-6 space-y-2 border-t border-dashed border-ink/10 pt-5 text-xs leading-relaxed text-ink/55">
        <p className="flex items-start gap-2">
          <Truck className="mt-0.5 size-4 shrink-0 text-brand-deep" />
          التوصيل داخل كربلاء خلال 24 ساعة، وباقي المحافظات خلال 2-5 أيام عمل.
        </p>
        <p className="flex items-start gap-2">
          <Banknote className="mt-0.5 size-4 shrink-0 text-brand-deep" />
          الدفع عند الاستلام متاح — أو عبر زين كاش / آسيا حوالة / تحويل بنكي.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function ProductDetailsPage() {
  return (
    <CartProvider>
      <WishlistProvider>
        <ProductPageContent />
      </WishlistProvider>
    </CartProvider>
  );
}

function ProductPageContent() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const data = useQuery(api.products.publicList);
  const { addToCart, openCart, count } = useCart();
  const { isInWishlist, toggle } = useWishlist();

  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const railRef = useRef<HTMLDivElement | null>(null);

  const doc = useMemo(
    () => data?.products.find((p) => p._id === id),
    [data, id],
  );
  const product = useMemo(() => (doc ? toStoreProduct(doc) : null), [doc]);
  const liked = product ? isInWishlist(product.id) : false;

  const images = useMemo(() => {
    if (!doc) return [];
    const urls = (doc.images ?? []).map((i) => i.url).filter(Boolean);
    return urls.length > 0 ? urls : product ? [product.image] : [];
  }, [doc, product]);

  const related = useMemo(() => {
    if (!data || !doc) return [];
    const category = doc.category ?? "";
    const sameCat = data.products.filter(
      (p) => p._id !== doc._id && (p.category ?? "") === category,
    );
    const others = data.products.filter(
      (p) => p._id !== doc._id && (p.category ?? "") !== category,
    );
    return [...sameCat, ...others].slice(0, 8).map(toStoreProduct);
  }, [data, doc]);

  // Reset + scroll to top whenever the product id changes
  useEffect(() => {
    setQty(1);
    setActiveImg(0);
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [id]);

  // SEO
  useEffect(() => {
    if (product) {
      document.title = `${product.name} | تل بغداد للتقنيات الحديثة`;
    } else {
      document.title = "المنتج | تل بغداد للتقنيات الحديثة";
    }
  }, [product]);

  const handleAdd = useCallback(() => {
    if (!product) return;
    const status = storeStockStatus(product);
    if (status === "out_of_stock") return;
    addToCart(product, qty);
    toast.success("تمت الإضافة إلى السلة بنجاح", {
      description: `${product.name} × ${qty}`,
      action: { label: "عرض السلة", onClick: openCart },
    });
    setQty(1);
  }, [product, qty, addToCart, openCart]);

  const handleShare = useCallback(async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product?.name ?? "منتج", url });
        return;
      } catch {
        /* user cancelled — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("تم نسخ رابط المنتج");
    } catch {
      toast.error("تعذر نسخ الرابط");
    }
  }, [product]);

  const scrollRail = useCallback((dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  }, []);

  /* -------- loading -------- */
  if (data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/logo.png"
            alt="شعار تل بغداد"
            className="size-20 animate-pulse rounded-full object-contain shadow-soft ring-1 ring-gold/40"
          />
          <Loader2 className="size-6 animate-spin text-brand" />
        </div>
      </div>
    );
  }

  /* -------- not found / unavailable -------- */
  if (!product || !doc) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4">
        <div className="flex max-w-md flex-col items-center gap-5 rounded-3xl border border-dashed border-ink/15 bg-mist px-8 py-16 text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-brand/10">
            <PackageSearch className="size-9 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-xl font-extrabold text-ink">المنتج غير متوفر</p>
            <p className="mt-2 text-sm leading-relaxed text-ink/55">
              يبدو أن هذا المنتج غير موجود أو لم يعد متاحاً. تصفح المتجر للعثور على أحدث الأجهزة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="btn-shine flex items-center gap-2 rounded-full bg-brand px-7 py-3 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-95"
          >
            <ArrowRight className="size-4" />
            العودة إلى المتجر
          </button>
        </div>
      </div>
    );
  }

  const badge = product.badge;
  const savingsLabel =
    doc.oldPrice && doc.oldPrice > doc.price
      ? `وفّر ${formatIQD(doc.oldPrice - doc.price)}`
      : undefined;
  const status = storeStockStatus(product);
  const outOfStock = status === "out_of_stock";

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-ink">
      {/* Compact header */}
      <header className="sticky top-0 z-40 border-b border-ink/5 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="group flex cursor-pointer items-center gap-2 rounded-full border border-ink/10 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-all hover:border-brand/40 hover:text-brand-deep active:scale-95"
          >
            <ArrowRight className="size-4 transition-transform group-hover:-translate-x-0.5" />
            رجوع
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex cursor-pointer items-center gap-2.5"
            aria-label="العودة للرئيسية"
          >
            <img
              src="/logo.png"
              alt="شعار تل بغداد"
              className="size-9 rounded-full object-contain ring-1 ring-gold/40"
            />
            <span className="font-display hidden text-base font-extrabold text-brand-deep sm:block">
              تل بغداد
            </span>
          </button>

          <button
            type="button"
            onClick={openCart}
            aria-label="سلة المشتريات"
            className="relative flex size-10 cursor-pointer items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:shadow-gold active:scale-90"
          >
            <ShoppingCart className="size-4.5" />
            {count > 0 && (
              <span className="bg-brand-gold-grad absolute -top-1 -left-1 flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-white">
                {count > 9 ? "9+" : count}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8">
        {/* Breadcrumb */}
        <nav
          className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1 text-xs text-ink/45"
          aria-label="مسار التنقل"
        >
          <button
            type="button"
            onClick={() => navigate("/")}
            className="cursor-pointer font-semibold text-ink/60 transition-colors hover:text-brand-deep"
          >
            الرئيسية
          </button>
          <ChevronLeft className="size-3.5 shrink-0" />
          {doc.category && (
            <>
              <span>{doc.category}</span>
              <ChevronLeft className="size-3.5 shrink-0" />
            </>
          )}
          <span className="font-semibold text-ink/70">{product.name}</span>
        </nav>

        {/* Two-column: gallery (right) + purchase panel (left, sticky) */}
        <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="min-w-0">
            <ImageGallery
              images={images}
              active={activeImg}
              onSelect={setActiveImg}
              badge={badge}
              savingsLabel={savingsLabel}
              outOfStock={outOfStock}
            />
          </div>

          <div className="min-w-0">
            <div className="lg:sticky lg:top-24 lg:pb-6">
              <PurchasePanel
                product={product}
                doc={doc}
                qty={qty}
                setQty={setQty}
                onAdd={handleAdd}
                onToggleWishlist={() => toggle(product)}
                liked={liked}
                onShare={handleShare}
              />
            </div>
          </div>
        </div>

        {/* Product information — full width, always visible below the sticky buy box */}
        <div className="mt-14 space-y-8 sm:mt-16">
          {doc.description && (
            <InfoSection icon={Sparkles} eyebrow="نبذة" title="الوصف">
              <p className="whitespace-pre-line text-sm leading-7 text-ink/70 sm:text-[15px]">
                {doc.description}
              </p>
            </InfoSection>
          )}

          {(doc.features ?? []).length > 0 && (
            <InfoSection icon={Zap} eyebrow="لماذا تختاره؟" title="المميزات">
              <div className="grid gap-3 sm:grid-cols-2">
                {(doc.features ?? []).map((f, i) => (
                  <div key={f} className="flex items-start gap-3 rounded-2xl border border-ink/5 bg-mist p-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand-deep">
                      <FeatureIcon index={i} />
                    </span>
                    <p className="pt-1 text-sm font-medium leading-relaxed text-ink/80">{f}</p>
                  </div>
                ))}
              </div>
            </InfoSection>
          )}

          <InfoSection icon={Cpu} eyebrow="المواصفات" title="جدول المواصفات الفنية">
            <div className="overflow-hidden rounded-2xl border border-ink/8">
              <table className="w-full border-collapse text-sm">
                <tbody>
                  {doc.category && <SpecRow label="القسم" value={doc.category} />}
                  {doc.brand && <SpecRow label="الماركة" value={doc.brand} />}
                  {doc.sku && <SpecRow label="رمز المنتج (SKU)" value={doc.sku} ltr />}
                  {doc.warranty && <SpecRow label="الضمان" value={doc.warranty} />}
                  {(doc.specs ?? []).map((s) => <SpecRow key={s} label="المواصفات" value={s} />)}
                </tbody>
              </table>
            </div>
          </InfoSection>

          <div className="grid gap-8 lg:grid-cols-2">
            {/* Warranty */}
            <InfoSection icon={ShieldCheck} eyebrow="راحة البال" title="الضمان وخدمة ما بعد البيع">
              <div className="space-y-3">
                <p className="text-sm leading-7 text-ink/70">
                  {doc.warranty ||
                    "ضمان رسمي على جميع الأجهزة مع دعم فني كامل — استبدل أو أصلح جهازك بكل ثقة."}
                </p>
                <ul className="space-y-2.5">
                  {[
                    "منتجات أصلية 100% من الوكالات المعتمدة",
                    "دعم فني متخصص وصيانة معتمدة داخل كربلاء",
                    "توثيق الفاتورة وبيانات الضمان مع كل عملية شراء",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-2.5 text-sm text-ink/70">
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </InfoSection>

            {/* Shipping + payment */}
            <div className="space-y-8">
              <InfoSection icon={Truck} eyebrow="التوصيل" title="الشحن والتوصيل">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-ink/5 bg-mist p-4">
                    <p className="font-display text-sm font-extrabold text-ink">كربلاء</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink/55">
                      توصيل سريع خلال 24 ساعة داخل المحافظة.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-ink/5 bg-mist p-4">
                    <p className="font-display text-sm font-extrabold text-ink">باقي المحافظات</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink/55">
                      التوصيل خلال 2-5 أيام عمل حسب المحافظة.
                    </p>
                  </div>
                </div>
              </InfoSection>

              <InfoSection icon={Banknote} eyebrow="طرق الدفع" title="وسائل الدفع المتاحة">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <PayChip icon={Banknote} label="الدفع عند الاستلام" />
                  <PayChip icon={Smartphone} label="زين كاش" />
                  <PayChip icon={Landmark} label="تحويل بنكي" />
                  <PayChip icon={Smartphone} label="آسيا حوالة" />
                  <PayChip icon={Wifi} label="محافظ رقمية" />
                  <PayChip icon={Headset} label="استشارة عبر الواتساب" />
                </div>
                <a
                  href={waLink(`مرحباً تل بغداد 👋 أستفسر عن: ${product.name}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 flex items-center justify-center gap-2 rounded-full border-2 border-[#25d366]/40 bg-[#25d366]/10 px-5 py-3 text-sm font-bold text-emerald-700 transition-all hover:bg-[#25d366]/20 active:scale-[0.98]"
                >
                  <Headset className="size-4" />
                  تواصل معنا على واتساب
                  <span dir="ltr" className="text-xs font-semibold opacity-70">
                    ({CONTACT.phoneDisplay})
                  </span>
                </a>
              </InfoSection>
            </div>
          </div>

          {/* Reviews */}
          <FadeUp>
            <section className="rounded-3xl border border-ink/8 bg-white p-6 sm:p-8">
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand-deep">
                    <Star className="size-5 fill-gold text-gold" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold tracking-wide text-gold-deep">آراء العملاء</p>
                    <h3 className="font-display text-lg font-extrabold leading-tight text-ink sm:text-xl">
                      تقييمات العملاء
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display text-4xl font-black text-ink">{product.rating}</span>
                  <div>
                    <RatingStars rating={product.rating} />
                    <p className="mt-0.5 text-xs text-ink/45">{product.reviews} تقييم موثق</p>
                  </div>
                </div>
              </div>

              {/* distribution */}
              <div className="mb-7 max-w-md space-y-1.5">
                {[5, 4, 3, 2, 1].map((star, idx) => {
                  const pct = distributionFor(product.rating)[idx];
                  return (
                    <div key={star} className="flex items-center gap-2.5 text-xs text-ink/55">
                      <span className="w-3 font-bold">{star}</span>
                      <Star className="size-3.5 fill-gold text-gold" />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/8">
                        <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-end">{pct}%</span>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {TESTIMONIALS.slice(0, 4).map((t) => (
                  <div key={t.name} className="flex flex-col gap-3 rounded-2xl border border-ink/5 bg-mist p-5">
                    <RatingStars rating={t.rating} />
                    <p className="text-sm leading-relaxed text-ink/70">{t.text}</p>
                    <div className="mt-auto flex items-center gap-2.5 border-t border-ink/5 pt-3">
                      <span className="flex size-9 items-center justify-center rounded-full bg-brand/10 font-display text-sm font-extrabold text-brand-deep">
                        {t.initial}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{t.name}</p>
                        <p className="text-[11px] text-ink/45">{t.role}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </FadeUp>

          {/* Related products */}
          {related.length > 0 && (
            <FadeUp>
              <section className="pt-2">
                <div className="mb-7 flex items-end justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand-deep">
                      <PackageSearch className="size-5" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold tracking-wide text-gold-deep">
                        قد يعجبك أيضاً
                      </p>
                      <h3 className="font-display text-lg font-extrabold leading-tight text-ink sm:text-xl">
                        منتجات مشابهة
                      </h3>
                    </div>
                  </div>
                  <div className="hidden items-center gap-2 lg:flex">
                    <button
                      type="button"
                      onClick={() => scrollRail(1)}
                      aria-label="التالى"
                      className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-ink/10 text-ink/60 transition-all hover:border-brand/40 hover:text-brand-deep active:scale-90"
                    >
                      <ChevronRight className="size-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollRail(-1)}
                      aria-label="السابق"
                      className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-ink/10 text-ink/60 transition-all hover:border-brand/40 hover:text-brand-deep active:scale-90"
                    >
                      <ChevronLeft className="size-4.5" />
                    </button>
                  </div>
                </div>

                <div
                  ref={railRef}
                  className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
                >
                  {related.map((p) => (
                    <div key={p.id} className="w-[72%] shrink-0 snap-start sm:w-[46%] lg:w-[24%]">
                      <ProductCard product={p} />
                    </div>
                  ))}
                </div>
              </section>
            </FadeUp>
          )}
        </div>
      </main>

      {/* Mobile sticky buy bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium text-ink/45">السعر</p>
            <p className="font-display truncate text-lg font-black text-brand">
              {formatIQD(product.price)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggle(product)}
            aria-label={liked ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
            className={cn(
              "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-all active:scale-90",
              liked ? "border-brand bg-brand/10 text-brand" : "border-ink/15 text-ink/60",
            )}
          >
            <Heart className={cn("size-5", liked && "fill-brand")} />
          </button>
          <button
            type="button"
            onClick={handleAdd}
            disabled={outOfStock}
            className={cn(
              "btn-shine flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-sm font-bold transition-all active:scale-[0.97]",
              outOfStock ? "cursor-not-allowed bg-ink/10 text-ink/40" : "bg-brand text-white shadow-brand",
            )}
          >
            <ShoppingCart className="size-4" />
            {outOfStock ? "نفذت الكمية" : "أضف إلى السلة"}
          </button>
        </div>
      </div>

      <CartDrawer />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

const FEATURE_ICONS = [Zap, Cpu, Camera, BatteryIcon, Gauge, Wifi, ShieldCheck, Sparkles];

function BatteryIcon(props: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      <rect x="2" y="7" width="16" height="10" rx="2" />
      <line x1="22" y1="11" x2="22" y2="13" />
      <line x1="6" y1="11" x2="6" y2="13" />
      <line x1="10" y1="11" x2="10" y2="13" />
    </svg>
  );
}

function FeatureIcon({ index }: { index: number }) {
  const Icon = FEATURE_ICONS[index % FEATURE_ICONS.length];
  return <Icon className="size-4.5" />;
}

function SpecRow({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <tr className="border-b border-ink/5 last:border-0 odd:bg-mist/60">
      <td className="w-40 px-4 py-3 text-xs font-bold text-ink/55">{label}</td>
      <td
        dir={ltr ? "ltr" : undefined}
        className={cn("px-4 py-3 text-sm font-medium text-ink", ltr && "text-right")}
      >
        {value}
      </td>
    </tr>
  );
}

function PayChip({ icon: Icon, label }: { icon: typeof Truck; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-ink/5 bg-mist px-3 py-3">
      <Icon className="size-4 shrink-0 text-brand-deep" />
      <span className="text-xs font-semibold leading-tight text-ink/70">{label}</span>
    </div>
  );
}

/** Deterministic pseudo rating distribution (5★ → 1★) derived from the rating. */
function distributionFor(rating: number): number[] {
  const base = [70, 20, 6, 3, 1];
  const shift = 5 - Math.round(rating); // 5★ → 0, 4★ → 1, ...
  return base.map((v, i) => base[(i + shift) % 5]);
}

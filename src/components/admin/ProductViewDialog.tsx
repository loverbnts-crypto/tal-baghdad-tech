import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatIQD } from "@/lib/store-data";
import {
  discountPercent,
  getStockStatus,
  STOCK_STATUS_BADGE,
  STOCK_STATUS_LABELS,
  type Product,
} from "@/lib/product-utils";
import { cn } from "@/lib/utils";
import {
  Barcode,
  Boxes,
  CalendarDays,
  Crown,
  Gem,
  Layers,
  Package,
  Pencil,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { useState } from "react";

interface ProductViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  onEdit?: () => void;
}

function InfoRow({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-ink/5 bg-mist/50 px-3.5 py-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand ring-1 ring-ink/5">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p
          className={cn(
            "truncate text-sm font-extrabold text-ink",
            mono && "font-mono text-xs",
          )}
        >
          {value || "—"}
        </p>
      </div>
    </div>
  );
}

export function ProductViewDialog({
  open,
  onOpenChange,
  product,
  onEdit,
}: ProductViewDialogProps) {
  const [activeImage, setActiveImage] = useState(0);

  if (!product) return null;

  const images = product.images ?? [];
  const current = images[activeImage]?.url ?? images[0]?.url;
  const status = getStockStatus(product);
  const discount = discountPercent(product.price, product.oldPrice);
  const joined = new Date(product._creationTime).toLocaleDateString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-ink/5 px-6 py-4 text-start">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-grad text-white shadow-brand">
                <Package className="size-5" />
              </span>
              <div>
                <DialogTitle className="font-display text-lg font-extrabold text-ink">
                  تفاصيل المنتج
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  نظرة كاملة على بيانات المنتج
                </DialogDescription>
              </div>
            </div>
            {onEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-full"
                onClick={onEdit}
              >
                <Pencil className="size-3.5" />
                تعديل
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="max-h-[74vh] overflow-y-auto px-6 py-5">
          <div className="flex flex-col gap-6">
            {/* Gallery + summary */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <div className="relative aspect-square overflow-hidden rounded-2xl border border-ink/8 bg-mist shadow-soft">
                  {current ? (
                    <img
                      src={current}
                      alt={product.nameAr}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <Package className="size-12" />
                    </div>
                  )}
                  {discount > 0 && (
                    <span className="absolute right-3 top-3 rounded-full bg-brand px-3 py-1 text-xs font-extrabold text-white shadow-brand">
                      خصم {discount}%
                    </span>
                  )}
                  {product.featured && (
                    <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-gold px-3 py-1 text-xs font-extrabold text-white shadow-gold">
                      <Sparkles className="size-3.5" />
                      مميز
                    </span>
                  )}
                </div>
                {images.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {images.map((img, index) => (
                      <button
                        key={img.storageId}
                        type="button"
                        onClick={() => setActiveImage(index)}
                        className={cn(
                          "size-14 shrink-0 overflow-hidden rounded-lg border-2 transition-all duration-200",
                          activeImage === index
                            ? "border-gold shadow-gold"
                            : "border-transparent opacity-70 hover:opacity-100",
                        )}
                      >
                        <img
                          src={img.url}
                          alt=""
                          className="size-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Summary */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {product.category && (
                    <Badge
                      variant="outline"
                      className="gap-1 rounded-full border-brand/25 bg-brand/5 text-[11px] font-bold text-brand"
                    >
                      <Tag className="size-3" />
                      {product.category}
                    </Badge>
                  )}
                  {product.brand && (
                    <Badge
                      variant="outline"
                      className="gap-1 rounded-full border-gold/40 bg-gold/10 text-[11px] font-bold text-gold-deep"
                    >
                      <Gem className="size-3" />
                      {product.brand}
                    </Badge>
                  )}
                  {product.condition && product.condition !== "جديد" && (
                    <Badge className="gap-1 rounded-full bg-ink/80 text-[11px] font-bold text-white">
                      <Gem className="size-3" />
                      {product.condition}
                    </Badge>
                  )}
                  {!product.isAvailable && (
                    <Badge className="rounded-full bg-ink/70 text-[11px] font-bold text-white">
                      غير متاح للبيع
                    </Badge>
                  )}
                </div>

                <h3 className="font-display text-xl font-extrabold leading-snug text-ink">
                  {product.nameAr}
                </h3>
                {product.nameEn && (
                  <p dir="ltr" className="text-start text-xs font-semibold text-muted-foreground">
                    {product.nameEn}
                  </p>
                )}

                <div className="mt-1 flex items-end gap-3">
                  <p className="font-display text-2xl font-extrabold text-brand">
                    {formatIQD(product.price)}
                  </p>
                  {product.oldPrice && product.oldPrice > product.price && (
                    <p className="pb-0.5 text-sm font-semibold text-muted-foreground line-through">
                      {formatIQD(product.oldPrice)}
                    </p>
                  )}
                </div>

                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1",
                      STOCK_STATUS_BADGE[status],
                    )}
                  >
                    <Boxes className="size-3.5" />
                    {STOCK_STATUS_LABELS[status]}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    الكمية المتوفرة:{" "}
                    <span className="font-extrabold text-ink">
                      {product.stockQuantity ?? 0}
                    </span>
                  </span>
                </div>

                {product.description && (
                  <p className="mt-1 rounded-xl border border-ink/5 bg-mist/50 p-3.5 text-sm leading-6 text-ink/75">
                    {product.description}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <InfoRow
                    icon={<Tag className="size-4" />}
                    label="رمز المنتج (SKU)"
                    value={product.sku ?? "—"}
                    mono
                  />
                  <InfoRow
                    icon={<Barcode className="size-4" />}
                    label="الباركود"
                    value={product.barcode ?? "—"}
                    mono
                  />
                  <InfoRow
                    icon={<ShieldCheck className="size-4" />}
                    label="الضمان"
                    value={product.warranty ?? "—"}
                  />
                  <InfoRow
                    icon={<Gem className="size-4" />}
                    label="حالة المنتج"
                    value={product.condition ?? "جديد"}
                  />
                  <InfoRow
                    icon={<CalendarDays className="size-4" />}
                    label="تاريخ الإضافة"
                    value={joined}
                  />
                </div>
              </div>
            </div>

            {/* Specs */}
            {product.specs && product.specs.length > 0 && (
              <section>
                <h4 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-brand/10 text-brand">
                    <Layers className="size-4" />
                  </span>
                  المواصفات الفنية
                </h4>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {product.specs.map((spec, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-2 rounded-xl border border-ink/5 bg-white px-3.5 py-2.5 text-sm font-semibold text-ink/75"
                    >
                      <span className="size-1.5 shrink-0 rounded-full bg-brand shadow-brand" />
                      {spec}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Features */}
            {product.features && product.features.length > 0 && (
              <section>
                <h4 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-gold/12 text-gold-deep">
                    <Crown className="size-4" />
                  </span>
                  مميزات المنتج
                </h4>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {product.features.map((feature, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-2 rounded-xl border border-ink/5 bg-white px-3.5 py-2.5 text-sm font-semibold text-ink/75"
                    >
                      <span className="size-1.5 shrink-0 rounded-full bg-gold shadow-gold" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

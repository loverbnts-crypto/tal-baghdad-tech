import type { Doc } from "@/convex/_generated/dataModel";

export type Product = Doc<"products">;

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

/** Product condition (حالة المنتج) — drives the المستعمل section. */
export const PRODUCT_CONDITIONS = [
  "جديد",
  "شبه جديد",
  "مستعمل بحالة ممتازة",
  "مستعمل بحالة جيدة",
] as const;
export type ProductCondition = (typeof PRODUCT_CONDITIONS)[number];

/** Automatic stock status: 0 → out, ≤ threshold → low, otherwise in stock. */
export function getStockStatus(
  product: Pick<Product, "stockQuantity" | "lowStockThreshold">,
): StockStatus {
  const qty = product.stockQuantity ?? 0;
  if (qty <= 0) return "out_of_stock";
  if (qty <= (product.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD)) {
    return "low_stock";
  }
  return "in_stock";
}

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  in_stock: "متوفر",
  low_stock: "كمية محدودة",
  out_of_stock: "نفذت الكمية",
};

export const STOCK_STATUS_BADGE: Record<StockStatus, string> = {
  in_stock: "bg-emerald-600/10 text-emerald-700 ring-emerald-600/25",
  low_stock: "bg-gold/15 text-gold-deep ring-gold/30",
  out_of_stock: "bg-brand/10 text-brand ring-brand/25",
};

/** Discount percentage between the old price and the current price (0 if none). */
export function discountPercent(
  price: number,
  oldPrice?: number | null,
): number {
  if (!oldPrice || oldPrice <= price || oldPrice <= 0) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

/** Whether a product is currently missing a main (first) image. */
export function hasImages(product: Pick<Product, "images">): boolean {
  return (product.images?.length ?? 0) > 0;
}

export function mainImage(
  product: Pick<Product, "images">,
): string | undefined {
  return product.images?.[0]?.url;
}

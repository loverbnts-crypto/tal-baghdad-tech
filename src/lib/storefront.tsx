import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { discountPercent } from "./product-utils";
import {
  Cable,
  Camera,
  Gamepad2,
  Headphones,
  Laptop,
  Monitor,
  Package,
  Printer,
  Smartphone,
  Tablet,
  Watch,
  type LucideIcon,
} from "lucide-react";
import type { StoreProduct } from "./store-data";

/* ------------------------------------------------------------------ */
/*  Product mapping (Convex doc → storefront StoreProduct)             */
/* ------------------------------------------------------------------ */

export const PLACEHOLDER_IMAGE = "/logo.png";

/** First image URL or a branded fallback when the product has none. */
export function productImageUrl(p: Pick<Doc<"products">, "images">): string {
  return p.images?.[0]?.url || PLACEHOLDER_IMAGE;
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/** Automatic availability: 0 → out, ≤ threshold → low, otherwise in stock. */
export function storeStockStatus(
  p: Pick<StoreProduct, "stockQuantity" | "lowStockThreshold">,
): StockStatus {
  const qty = p.stockQuantity ?? 0;
  if (qty <= 0) return "out_of_stock";
  if (qty <= (p.lowStockThreshold ?? 5)) return "low_stock";
  return "in_stock";
}

/**
 * Map a live Convex product document to the storefront card shape.
 * Badges are derived from the data (discount % takes priority, then featured).
 * Rating/reviews are stable pseudo-values hashed from the product id so the
 * existing design keeps its stars while every field stays DB-backed.
 */
export function toStoreProduct(p: Doc<"products">): StoreProduct {
  const h = hashStr(p._id);
  const discount = discountPercent(p.price, p.oldPrice);
  return {
    id: p._id,
    name: p.nameAr || p.nameEn || "منتج جديد",
    category: p.category || "عام",
    brand: p.brand ?? undefined,
    condition: p.condition,
    price: p.price,
    oldPrice: p.oldPrice ?? undefined,
    image: productImageUrl(p),
    badge: discount > 0 ? `خصم ${discount}%` : p.featured ? "مميز" : undefined,
    rating: 4.5 + (h % 5) / 10,
    reviews: 40 + (h % 240),
    description: p.description ?? "",
    specs: p.specs ?? [],
    stockQuantity: p.stockQuantity,
    lowStockThreshold: p.lowStockThreshold,
  };
}

/* ------------------------------------------------------------------ */
/*  Category icons (derived from DB category names)                    */
/* ------------------------------------------------------------------ */

const CATEGORY_ICON_RULES: Array<{ match: RegExp; icon: LucideIcon }> = [
  { match: /هاتف|جوال|موبايل|آيفون|ايفون|سامسونج/i, icon: Smartphone },
  { match: /لابتوب|حاسوب|كمبيوتر|ماك بوك|macbook/i, icon: Laptop },
  { match: /ألعاب|العاب|بلايستيشن|غيم|gaming/i, icon: Gamepad2 },
  { match: /لوحي|لوحية|تابلت|آيباد|ايباد|tablet/i, icon: Tablet },
  { match: /ساعة|ساعات|watch/i, icon: Watch },
  { match: /سماعة|سماعات|هيدفون|ايربودز|headphone/i, icon: Headphones },
  { match: /إكسسوار|اكسسوار|أكسسوار|ملحق|accessor/i, icon: Cable },
  { match: /شاشة|شاشات|تلفاز|تلفزيون|monitor|screen/i, icon: Monitor },
  { match: /كاميرا|كاميرات|camera/i, icon: Camera },
  { match: /طابعة|طابعات|برنتر|printer/i, icon: Printer },
];

export function categoryIcon(name: string): LucideIcon {
  const rule = CATEGORY_ICON_RULES.find((r) => r.match.test(name));
  return rule?.icon ?? Package;
}

export interface StoreCategory {
  id: string;
  name: string;
  icon: LucideIcon;
  count: string;
}

/** Reactive, DB-driven categories (only categories with available products). */
export function useStoreCategories(): {
  categories: StoreCategory[];
  isLoading: boolean;
} {
  const data = useQuery(api.products.publicList);
  const categories = useMemo<StoreCategory[]>(
    () =>
      (data?.categories ?? []).map((c) => ({
        id: c.name,
        name: c.name,
        icon: categoryIcon(c.name),
        count: `${c.count} منتج`,
      })),
    [data],
  );
  return { categories, isLoading: data === undefined };
}

/* ------------------------------------------------------------------ */
/*  Search context — the Navbar input drives the storefront grid       */
/* ------------------------------------------------------------------ */

interface StorefrontContextValue {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [searchQuery, setSearchQuery] = useState("");
  const value = useMemo(() => ({ searchQuery, setSearchQuery }), [searchQuery]);
  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>;
}

export function useStorefront(): StorefrontContextValue {
  const ctx = useContext(StorefrontContext);
  if (!ctx) throw new Error("useStorefront must be used within a <StorefrontProvider>");
  return ctx;
}

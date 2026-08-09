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
/*  Canonical store categories — ALWAYS shown in the category cards,   */
/*  the footer «الأقسام» column and any other menu, even when a        */
/*  section has no products yet. Each links to its own homepage        */
/*  section anchor so the click lands exactly where the user expects.  */
/* ------------------------------------------------------------------ */

export interface StoreCategoryLink {
  name: string;
  icon: LucideIcon;
  href: string;
  /** Matches DB category names to tally the live product count. */
  match: RegExp;
}

/** The four canonical storefront sections, in display order. */
export const STORE_CATEGORY_LINKS: StoreCategoryLink[] = [
  {
    name: "الهواتف",
    icon: Smartphone,
    href: "#products",
    match:
      /هاتف|هواتف|جوال|جوالات|موبايل|موبايلات|آيفون|ايفون|سامسونج|شاومي|نوكيا|ريلمي|هونر|realme|honor|iphone|phone|mobile|smartphone/i,
  },
  {
    name: "الحاسبات",
    icon: Laptop,
    href: "#laptops",
    match:
      /لابتوب|ابتوب|حاسوب|حواسيب|حاسبات|كمبيوتر|كمبيوترات|نوتبوك|ماك|ماك بوك|macbook|ديل|لينوفو|hp|asus|acer|msi|laptop|computer/i,
  },
  {
    name: "الأجهزة اللوحية",
    icon: Tablet,
    href: "#tablets",
    match:
      /لوحي|لوحية|تابلت|تبليت|تيبلت|آيباد|ايباد|أيباد|ipad|tablet|galaxy tab/i,
  },
  {
    name: "الألعاب والإكسسوارات",
    icon: Gamepad2,
    href: "#accessories",
    match:
      /ألعاب|العاب|بلاي|بليستيشن|غيم|غيمر|gaming|ps5|ps4|xbox|ننتندو|نينتندو|إكسسوار|اكسسوار|أكسسوار|ملحق|سماعة|سماعات|ساعة|ساعات|كابل|شاحن|جراب|قاعدة|باور|power|accessor|headphone|watch/i,
  },
];

/** Live product count per canonical section (0 when empty). */
export function useStoreCategoryCounts(): {
  counts: Map<string, number>;
  isLoading: boolean;
} {
  const { categories, isLoading } = useStoreCategories();
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const link of STORE_CATEGORY_LINKS) {
      const total = categories.reduce(
        (sum, cat) =>
          sum + (link.match.test(cat.name) ? parseInt(cat.count, 10) || 0 : 0),
        0,
      );
      map.set(link.name, total);
    }
    return map;
  }, [categories]);
  return { counts, isLoading };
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

/* ------------------------------------------------------------------ */
/*  Tolerant search matching — the navbar query drives the grids       */
/* ------------------------------------------------------------------ */

/** Normalize Arabic/Latin text for forgiving search: strips diacritics
 *  and tatweel, folds hamza/alef variants to plain «ا», and unifies تاء
 *  مربوطة and ألف مقصورة so «ايفون» matches «آيفون» and both spellings
 *  of «سامسونج» work. */
export function normalizeForSearch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when the product matches the (already-normalized) search needle.
 *  Searches the Arabic/Latin name, brand, category, description and every
 *  spec line — so «256» finds «256GB» and «سامسونج» finds the brand. */
export function productMatchesQuery(
  p: Pick<Doc<"products">, "nameAr" | "nameEn" | "brand" | "category" | "description" | "specs">,
  needle: string,
): boolean {
  if (!needle) return true;
  const haystack = [
    p.nameAr ?? "",
    p.nameEn ?? "",
    p.brand ?? "",
    p.category ?? "",
    p.description ?? "",
    ...(p.specs ?? []),
  ]
    .map(normalizeForSearch)
    .join(" ");
  return haystack.includes(needle);
}

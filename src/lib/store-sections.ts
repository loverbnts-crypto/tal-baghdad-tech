import type { Doc } from "@/convex/_generated/dataModel";

/* ------------------------------------------------------------------ */
/*  Homepage store sections — config + data rules (frontend-only)      */
/* ------------------------------------------------------------------ */
/*  These sections are fully data-driven from the products table. The   */
/*  admin can override show/hide, order, titles, brands, counts and     */
/*  even pick the exact products — configs are now stored in the typed  */
/*  Convex `storeSections` table (src/convex/storeSections.ts).         */

export type StoreSectionKey =
  | "phones"
  | "newArrivals"
  | "laptops"
  | "bestLaptops"
  | "gaming"
  | "tablets"
  | "accessories"
  | "used"
  | "offers";

/** How a section is rendered on the homepage. */
export type StoreSectionKind = "grid" | "rail" | "banner";

/** Per-section config. Defaults are auto-derived; admin overrides come
 *  from the typed `storeSections` Convex table. */
export interface StoreSectionConfig {
  key: StoreSectionKey;
  label: string; // admin-facing label
  enabled: boolean;
  title?: string; // public heading override
  eyebrow?: string; // public eyebrow override
  brands?: string[]; // tab filter (empty = all brands)
  maxCount?: number; // grid products limit
  railCount?: number; // rail products limit
  productIds?: string[]; // exact products (empty = auto from the rule)
}

/** The store sections, enabled by default. */
export const STORE_SECTION_DEFAULTS: StoreSectionConfig[] = [
  { key: "phones", label: "الهواتف", enabled: true },
  { key: "newArrivals", label: "وصل حديثاً", enabled: true },
  { key: "laptops", label: "الحاسبات", enabled: true },
  { key: "bestLaptops", label: "أفضل اللابتوبات", enabled: true },
  { key: "gaming", label: "أجهزة الألعاب", enabled: true },
  { key: "tablets", label: "الأجهزة اللوحية", enabled: true },
  { key: "accessories", label: "الألعاب والإكسسوارات", enabled: true },
  { key: "used", label: "المستعمل", enabled: true },
  { key: "offers", label: "العروض", enabled: true },
];

/** How each section maps to products (category keywords) + its defaults. */
export interface SectionRule {
  key: StoreSectionKey;
  kind: StoreSectionKind;
  match: RegExp; // matches the product category
  eyebrow: string;
  title: string;
  /** Preferred brand tab order — the listed brands first, then the rest. */
  brands: string[];
  /** Featured products float to the top (used for "best" rails). */
  featuredFirst?: boolean;
  /** Also include products whose condition marks them used (حالة المنتج). */
  includeUsedCondition?: boolean;
  /** Show EVERY product in the store regardless of category (the homepage
   *  «المنتجات» section) — ignores admin product picks and count caps. */
  matchAll?: boolean;
}

export const SECTION_RULES: Record<StoreSectionKey, SectionRule> = {
  phones: {
    key: "phones",
    kind: "grid",
    // Singular + Arabic plural/definite forms (هواتف / الهواتف / جوالات /
    // موبايلات / ايفونات…) so every phone category spelling is caught.
    match:
      /هاتف|هواتف|الهواتف|جوال|جوالات|موبايل|موبايلات|آيفون|ايفون|ايفونات|آيفونات|سامسونج|شاومي|نوكيا|ريلمي|هونر|انفنيكس|انفينكس|تكنو|بوكو|realme|honor|infinix|tecno|poco|oppo|oneplus|phone|mobile|smartphone|iphone/i,
    eyebrow: "قسم الهواتف",
    title: "الهواتف الذكية",
    brands: ["Apple", "Samsung", "Xiaomi", "Honor", "Realme", "Poco", "Infinix", "Tecno"],
  },
  newArrivals: {
    key: "newArrivals",
    kind: "rail",
    match: /^/,
    eyebrow: "وصل حديثاً",
    title: "وصل حديثاً",
    brands: [],
  },
  laptops: {
    key: "laptops",
    kind: "grid",
    // Plural/definite Arabic forms (لابتوبات / حاسبات / حواسيب …) included
    // so categories like "حاسبات" or "لابتوبات" always match.
    match:
      /لابتوب|لابتوبات|حاسوب|حواسيب|حاسبات|الحاسبات|كمبيوتر|كمبيوترات|نوتبوك|ماك|macbook|notebook|notebooks|ديل|لينوفو|hp|asus|acer|msi|طابعة|شاشة|laptop|computer/i,
    eyebrow: "قسم الحاسبات",
    title: "الحاسبات",
    brands: ["Lenovo", "Dell", "HP", "Asus", "Acer", "MSI"],
  },
  bestLaptops: {
    key: "bestLaptops",
    kind: "rail",
    match:
      /لابتوب|لابتوبات|حاسوب|حواسيب|حاسبات|الحاسبات|كمبيوتر|كمبيوترات|نوتبوك|ماك|macbook|notebook|notebooks|ديل|لينوفو|hp|asus|acer|msi|طابعة|شاشة|laptop|computer/i,
    eyebrow: "اختيار الخبراء",
    title: "أفضل اللابتوبات",
    brands: [],
    featuredFirst: true,
  },
  gaming: {
    key: "gaming",
    kind: "rail",
    match: /ألعاب|العاب|بلاي|بليستيشن|غيم|gaming|ps5|ps4|xbox|ننتندو/i,
    eyebrow: "قسم الألعاب",
    title: "أجهزة الألعاب",
    brands: [],
  },
  tablets: {
    key: "tablets",
    kind: "grid",
    // Arabic + English forms for tablets (أجهزة لوحية / تابلت / آيباد …)
    // so every tablet category spelling is caught.
    match:
      /لوحي|لوحية|الأجهزة اللوحية|تابلت|تبليت|تيبلت|آيباد|ايباد|أيباد|ipad|tablet|tablets|samsung tab|galaxy tab/i,
    eyebrow: "قسم الأجهزة اللوحية",
    title: "الأجهزة اللوحية",
    brands: ["Apple", "Samsung", "Lenovo", "Huawei", "Xiaomi"],
  },
  accessories: {
    key: "accessories",
    kind: "rail",
    // Gaming + accessories together — the homepage section is named
    // «الألعاب والإكسسوارات», so consoles, controllers, headsets,
    // chargers, covers etc. all land here automatically.
    match:
      /ألعاب|العاب|بلاي|بليستيشن|بلايستيشن|غيم|غيمر|gaming|ps5|ps4|xbox|ننتندو|نينتندو|إكسسوار|اكسسوار|أكسسوار|ملحق|سماعة|ساعة|كابل|شاحن|جراب|قاعدة|باور|power|accessor|headphone|watch/i,
    eyebrow: "قسم الألعاب والإكسسوارات",
    title: "الألعاب والإكسسوارات",
    brands: [],
  },
  used: {
    key: "used",
    kind: "rail",
    match: /مستعمل|استعمال|used|second/i,
    eyebrow: "قسم المستعمل",
    title: "أجهزة مستعملة بحالة ممتازة",
    brands: [],
    includeUsedCondition: true,
  },
  offers: {
    key: "offers",
    kind: "banner",
    match: /^$/,
    eyebrow: "خصومات حصرية",
    title: "عروض لا تفوّت",
    brands: [],
  },
};

/** The homepage «المنتجات» grid — EVERY product the admin uploaded (phones,
 *  laptops, accessories, gaming, anything) in one grid with dynamic brand
 *  circles. No category filter, no count cap, no admin product picks. */
export const ALL_PRODUCTS_RULE: SectionRule = {
  key: "phones",
  kind: "grid",
  match: /^/,
  matchAll: true,
  eyebrow: "كل المنتجات",
  title: "المنتجات",
  brands: [],
};

export function categoryMatches(rule: SectionRule, category?: string): boolean {
  if (!category) return false;
  return rule.match.test(category);
}

/** Whether a product belongs to a section: by its category keywords, and for
 *  the used section also by its condition (حالة المنتج — anything but جديد). */
export function productMatchesRule(
  rule: SectionRule,
  p: Pick<Doc<"products">, "category" | "condition">,
): boolean {
  if (rule.matchAll) return true;
  if (categoryMatches(rule, p.category)) return true;
  if (rule.includeUsedCondition && p.condition && p.condition !== "جديد") {
    return true;
  }
  return false;
}

/** Brand of a product — or "أخرى" when unset. */
export function productBrand(p: Doc<"products">): string {
  return p.brand?.trim() || "أخرى";
}

/** Order brands: preferred list first, then the rest alphabetically. */
export function sortBrands(brands: string[], preferred: string[]): string[] {
  const pref = preferred.filter((b) => brands.includes(b));
  const rest = brands
    .filter((b) => !preferred.includes(b))
    .sort((a, b) => a.localeCompare(b, "ar"));
  return [...pref, ...rest];
}

/** Sort products for a section: (optional featured first) then newest. */
export function sortForRule(rule: SectionRule, list: Doc<"products">[]) {
  return [...list].sort((a, b) => {
    if (rule.featuredFirst) {
      const af = a.featured ? 0 : 1;
      const bf = b.featured ? 0 : 1;
      if (af !== bf) return af - bf;
    }
    return b._creationTime - a._creationTime;
  });
}

/* ------------------------------------------------------------------ */
/*  Stored configs (typed Convex table) → merged config                */
/* ------------------------------------------------------------------ */

/** Merge the typed configs from the `storeSections` table over the built-in
 *  defaults, preserving the stored display order and appending any sections
 *  that haven't been configured yet. */
export function mergeStoreConfigs(
  stored: StoreSectionConfig[],
): StoreSectionConfig[] {
  const defaultsByKey = new Map(
    STORE_SECTION_DEFAULTS.map((c) => [c.key, { ...c }]),
  );
  const ordered: StoreSectionConfig[] = [];

  for (const item of stored) {
    if (!item || !defaultsByKey.has(item.key)) continue;
    const base = defaultsByKey.get(item.key)!;
    const merged: StoreSectionConfig = {
      ...base,
      ...item,
      enabled: typeof item.enabled === "boolean" ? item.enabled : base.enabled,
      title:
        typeof item.title === "string" && item.title.trim()
          ? item.title.trim()
          : base.title,
      eyebrow:
        typeof item.eyebrow === "string" && item.eyebrow.trim()
          ? item.eyebrow.trim()
          : base.eyebrow,
      brands: Array.isArray(item.brands) ? item.brands : base.brands,
      maxCount: typeof item.maxCount === "number" ? item.maxCount : base.maxCount,
      railCount:
        typeof item.railCount === "number" ? item.railCount : base.railCount,
      productIds: Array.isArray(item.productIds)
        ? item.productIds.filter((id): id is string => typeof id === "string")
        : undefined,
    };
    ordered.push(merged);
    defaultsByKey.delete(item.key);
  }

  // Append defaults the admin hasn't stored yet — new sections stay visible.
  for (const cfg of STORE_SECTION_DEFAULTS) {
    if (defaultsByKey.has(cfg.key)) ordered.push({ ...cfg });
  }
  return ordered;
}

/** Legacy reader: the config used to live inside the `homeSections` CMS JSON.
 *  Kept for migration — old saved JSON still works until an admin re-saves
 *  through the typed table. */
export function readStoreSectionConfigs(value: unknown): StoreSectionConfig[] {
  const raw = (value as { storeSections?: unknown } | undefined)?.storeSections;
  if (!Array.isArray(raw)) return STORE_SECTION_DEFAULTS.map((c) => ({ ...c }));
  return mergeStoreConfigs(raw as StoreSectionConfig[]);
}

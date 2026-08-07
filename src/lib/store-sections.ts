import type { Doc } from "@/convex/_generated/dataModel";

/* ------------------------------------------------------------------ */
/*  Homepage store sections — config + data rules (frontend-only)      */
/* ------------------------------------------------------------------ */
/*  These sections are fully data-driven from the products table. The   */
/*  admin can override show/hide, order, titles, brands, counts and     */
/*  even pick the exact products via the existing CMS "homeSections"    */
/*  storage (free-form v.any JSON — no backend changes needed).         */

export type StoreSectionKey =
  | "phones"
  | "newArrivals"
  | "laptops"
  | "bestLaptops"
  | "gaming"
  | "accessories"
  | "used"
  | "offers";

/** How a section is rendered on the homepage. */
export type StoreSectionKind = "grid" | "rail" | "banner";

/** Per-section config. Defaults are auto-derived; admin overrides come
 *  from the CMS homeSections storage (values merged by key). */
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

/** The 8 store sections, enabled by default. */
export const STORE_SECTION_DEFAULTS: StoreSectionConfig[] = [
  { key: "phones", label: "الهواتف", enabled: true },
  { key: "newArrivals", label: "وصل حديثاً", enabled: true },
  { key: "laptops", label: "اللابتوبات", enabled: true },
  { key: "bestLaptops", label: "أفضل اللابتوبات", enabled: true },
  { key: "gaming", label: "أجهزة الألعاب", enabled: true },
  { key: "accessories", label: "الإكسسوارات", enabled: true },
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
}

export const SECTION_RULES: Record<StoreSectionKey, SectionRule> = {
  phones: {
    key: "phones",
    kind: "grid",
    match:
      /هاتف|جوال|موبايل|آيفون|ايفون|سامسونج|شاومي|نوكيا|realme|honor|infinix|tecno|poco|oppo|oneplus/i,
    eyebrow: "قسم الهواتف",
    title: "أحدث الهواتف",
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
    match:
      /لابتوب|حاسوب|كمبيوتر|ماك|macbook|macbook|notebook|ديل|لينوفو|hp|asus|acer|msi|طابعة|شاشة/i,
    eyebrow: "قسم اللابتوبات",
    title: "أفضل اللابتوبات",
    brands: ["Lenovo", "Dell", "HP", "Asus", "Acer", "MSI"],
  },
  bestLaptops: {
    key: "bestLaptops",
    kind: "rail",
    match:
      /لابتوب|حاسوب|كمبيوتر|ماك|macbook|macbook|notebook|ديل|لينوفو|hp|asus|acer|msi|طابعة|شاشة/i,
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
  accessories: {
    key: "accessories",
    kind: "rail",
    match:
      /إكسسوار|اكسسوار|أكسسوار|ملحق|سماعة|ساعة|كابل|شاحن|جراب|قاعدة|باور|power|accessor|headphone|watch/i,
    eyebrow: "قسم الإكسسوارات",
    title: "الإكسسوارات",
    brands: [],
  },
  used: {
    key: "used",
    kind: "rail",
    match: /مستعمل|استعمال|used|second/i,
    eyebrow: "قسم المستعمل",
    title: "أجهزة مستعملة بحالة ممتازة",
    brands: [],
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

export function categoryMatches(rule: SectionRule, category?: string): boolean {
  if (!category) return false;
  return rule.match.test(category);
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
/*  Admin overrides → merged config (reads the CMS homeSections JSON)  */
/* ------------------------------------------------------------------ */

/** Merge admin overrides (stored in `homeSections.storeSections`) over the
 *  built-in defaults, preserving the admin-defined display order and
 *  appending any sections the admin hasn't configured yet. */
export function readStoreSectionConfigs(value: unknown): StoreSectionConfig[] {
  const raw = (value as { storeSections?: unknown } | undefined)?.storeSections;
  if (!Array.isArray(raw)) return STORE_SECTION_DEFAULTS.map((c) => ({ ...c }));

  const defaultsByKey = new Map(
    STORE_SECTION_DEFAULTS.map((c) => [c.key, { ...c }]),
  );
  const ordered: StoreSectionConfig[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Partial<StoreSectionConfig>;
    const key = obj.key;
    if (!key || !defaultsByKey.has(key)) continue;
    const base = defaultsByKey.get(key)!;
    const merged: StoreSectionConfig = {
      ...base,
      ...obj,
      enabled: typeof obj.enabled === "boolean" ? obj.enabled : base.enabled,
      title: typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : base.title,
      eyebrow:
        typeof obj.eyebrow === "string" && obj.eyebrow.trim()
          ? obj.eyebrow.trim()
          : base.eyebrow,
      brands: Array.isArray(obj.brands) ? obj.brands : base.brands,
      maxCount: typeof obj.maxCount === "number" ? obj.maxCount : base.maxCount,
      railCount:
        typeof obj.railCount === "number" ? obj.railCount : base.railCount,
      productIds: Array.isArray(obj.productIds)
        ? obj.productIds.filter((id): id is string => typeof id === "string")
        : undefined,
    };
    ordered.push(merged);
    defaultsByKey.delete(key);
  }

  // Append defaults the admin hasn't stored yet — new sections stay visible.
  for (const cfg of STORE_SECTION_DEFAULTS) {
    if (defaultsByKey.has(cfg.key)) ordered.push({ ...cfg });
  }
  return ordered;
}

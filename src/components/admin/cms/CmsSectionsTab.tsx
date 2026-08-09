import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Switch } from "@/components/ui/switch";
import {
  CMS_DEFAULTS,
  type CmsHomeSections,
  type HomeSectionKey,
} from "@/convex/cmsDefaults";
import { errorText, useCmsSection } from "@/lib/cms-utils";
import {
  mergeStoreConfigs,
  productMatchesRule,
  SECTION_RULES,
  STORE_SECTION_DEFAULTS,
  type StoreSectionConfig,
  type StoreSectionKey,
} from "@/lib/store-sections";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowUp,
  Cable,
  ChevronDown,
  ChevronUp,
  Flame,
  Gamepad2,
  GripVertical,
  Laptop,
  LayoutGrid,
  Megaphone,
  Package,
  RefreshCcw,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CmsSaveBar, SectionCard } from "./CmsShared";

/* ------------------------------------------------------------------ */
/*  Legacy CMS homepage sections (the 3 that remain admin-managed)     */
/* ------------------------------------------------------------------ */

const LEGACY_KEYS: HomeSectionKey[] = ["featured", "newProducts", "bestSellers"];

const SECTION_ICONS: Record<HomeSectionKey, LucideIcon> = {
  featured: Sparkles,
  newProducts: Package,
  bestSellers: Flame,
};

/* ------------------------------------------------------------------ */
/*  Store sections (the 9 product-driven homepage sections)            */
/* ------------------------------------------------------------------ */

const STORE_ICONS: Record<StoreSectionKey, LucideIcon> = {
  phones: Smartphone,
  newArrivals: Sparkles,
  laptops: Laptop,
  bestLaptops: Trophy,
  gaming: Gamepad2,
  tablets: Tablet,
  accessories: Cable,
  used: RefreshCcw,
  offers: Megaphone,
};

function productLabel(p: Doc<"products">): string {
  return `${p.nameAr || p.nameEn || "منتج"}${p.brand ? ` — ${p.brand}` : ""}`;
}

/* One store-section editor row (drag reorder, toggle, title, count,
   brands, product picker). */
function StoreSectionRow({
  section,
  index,
  total,
  onPatch,
  onMove,
  onDrop,
  onDragStart,
  allProducts,
}: {
  section: StoreSectionConfig;
  index: number;
  total: number;
  onPatch: (key: StoreSectionKey, patch: Partial<StoreSectionConfig>) => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onDrop: (targetIndex: number) => void;
  onDragStart: (index: number) => void;
  allProducts: Doc<"products">[];
}) {
  const [open, setOpen] = useState(false);
  const rule = SECTION_RULES[section.key];
  const Icon = STORE_ICONS[section.key] ?? Package;

  /* Products eligible for this section (category/condition match), for the picker. */
  const eligible = useMemo(
    () => allProducts.filter((p) => productMatchesRule(rule, p)),
    [allProducts, rule],
  );
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return eligible.slice(0, 40);
    return eligible
      .filter((p) => productLabel(p).toLowerCase().includes(query))
      .slice(0, 40);
  }, [eligible, q]);

  const picked = useMemo(
    () => new Set(section.productIds ?? []),
    [section.productIds],
  );

  const toggleProduct = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onPatch(section.key, { productIds: [...next] });
  };

  const toggleBrand = (brand: string) => {
    const current = section.brands ?? [];
    const next = current.includes(brand)
      ? current.filter((b) => b !== brand)
      : [...current, brand];
    onPatch(section.key, { brands: next });
  };

  const brands = useMemo(() => {
    const set = new Set(
      allProducts.map((p) => p.brand).filter((b): b is string => Boolean(b)),
    );
    return [...set].sort((a, b) => a.localeCompare(b, "ar"));
  }, [allProducts]);

  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDrop(index)}
      className={cn(
        "rounded-2xl border border-ink/8 bg-white shadow-soft transition-all hover:border-brand/25",
        open && "ring-2 ring-brand/15",
      )}
    >
      <div className="flex items-center gap-3 p-3.5">
        <span
          className="cursor-grab text-ink/25 transition-colors hover:text-brand active:cursor-grabbing"
          aria-label="سحب لإعادة الترتيب"
        >
          <GripVertical className="size-5" />
        </span>

        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand-deep">
          <Icon className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-sm font-extrabold text-ink">
            {section.label}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {section.enabled ? "ظاهر في الصفحة الرئيسية" : "مخفي حالياً"}
            {section.productIds && section.productIds.length > 0
              ? ` — ${section.productIds.length} منتج محدد`
              : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
            aria-label="تحريك لأعلى"
          >
            <ArrowUp className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
            aria-label="تحريك لأسفل"
          >
            <ArrowDown className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={cn(
              "flex size-9 items-center justify-center rounded-xl border transition-colors",
              open
                ? "border-brand/40 bg-brand/10 text-brand"
                : "border-ink/10 bg-white text-ink/60 hover:border-brand/40 hover:text-brand",
            )}
            aria-label="إعدادات القسم"
          >
            {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
          <Switch
            checked={section.enabled}
            onCheckedChange={(v) => onPatch(section.key, { enabled: v })}
            aria-label={`تفعيل ${section.label}`}
          />
        </div>
      </div>

      {open && (
        <div className="grid gap-4 border-t border-ink/5 p-4 sm:grid-cols-2">
          {/* Title + eyebrow overrides */}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink/70">عنوان القسم</span>
            <input
              value={section.title ?? ""}
              onChange={(e) => onPatch(section.key, { title: e.target.value })}
              placeholder={rule.title}
              className="h-10 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink/70">الشعار أعلى العنوان</span>
            <input
              value={section.eyebrow ?? ""}
              onChange={(e) => onPatch(section.key, { eyebrow: e.target.value })}
              placeholder={rule.eyebrow}
              className="h-10 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
            />
          </label>

          {/* Count */}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink/70">
              {rule.kind === "grid" ? "عدد المنتجات في الشبكة" : "عدد المنتجات في السلايدر"}
            </span>
            <input
              type="number"
              min={1}
              max={24}
              value={rule.kind === "grid" ? section.maxCount ?? 10 : section.railCount ?? 8}
              onChange={(e) =>
                onPatch(section.key, {
                  ...(rule.kind === "grid"
                    ? { maxCount: Number(e.target.value) }
                    : { railCount: Number(e.target.value) }),
                })
              }
              className="h-10 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-semibold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
            />
          </label>

          {/* Brands (grid sections with tabs only) */}
          {rule.kind === "grid" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-ink/70">
                علامات التبويب (اتركها فارغة لعرض الكل)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {brands.map((b) => {
                  const active = (section.brands ?? []).includes(b);
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => toggleBrand(b)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-[11px] font-bold transition-all active:scale-95",
                        active
                          ? "border-brand bg-brand text-white shadow-brand"
                          : "border-ink/10 bg-white text-ink/55 hover:border-brand/40 hover:text-brand",
                      )}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Product picker */}
          {rule.kind !== "banner" && (
            <div className={cn("flex flex-col gap-1.5", rule.kind === "grid" && "sm:col-span-2")}>
              <span className="text-xs font-bold text-ink/70">
                اختيار منتجات محددة (اختياري — فارغ = تلقائي حسب القسم)
              </span>
              <div className="relative">
                <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink/30" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="ابحث عن منتج…"
                  className="h-10 w-full rounded-xl border border-ink/10 bg-white pr-9 pl-3 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                />
              </div>
              <div className="max-h-44 overflow-y-auto rounded-xl border border-ink/10 p-2">
                {filtered.length === 0 && (
                  <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                    لا توجد منتجات مطابقة لهذا القسم
                  </p>
                )}
                {filtered.map((p) => {
                  const active = picked.has(p._id);
                  return (
                    <label
                      key={p._id}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors",
                        active ? "bg-brand/10" : "hover:bg-mist",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleProduct(p._id)}
                        className="size-4 accent-[#c62828]"
                      />
                      <span className="truncate text-xs font-semibold text-ink">
                        {productLabel(p)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Tab — store sections (typed backend) + legacy CMS sections         */
/* ------------------------------------------------------------------ */

export default function CmsSectionsTab() {
  // Legacy 3 sections still live in the CMS homeSections JSON.
  const { value, save, saving } = useCmsSection("homeSections");
  const [sections, setSections] = useState<CmsHomeSections["sections"]>([
    ...CMS_DEFAULTS.homeSections.sections,
  ]);

  // Store sections now live in the typed `storeSections` Convex table.
  const storedStore = useQuery(api.storeSections.listStoreSections);
  const saveStoreSections = useMutation(api.storeSections.saveStoreSections);
  const [storeSections, setStoreSections] = useState<StoreSectionConfig[]>(
    STORE_SECTION_DEFAULTS.map((c) => ({ ...c })),
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [savingStore, setSavingStore] = useState(false);

  const products = useQuery(api.products.publicList);
  const allProducts = useMemo(
    () => (products?.products ?? []) as Doc<"products">[],
    [products],
  );

  useEffect(() => {
    const all = ((value as CmsHomeSections) ?? CMS_DEFAULTS.homeSections).sections;
    setSections(all.filter((s) => LEGACY_KEYS.includes(s.key)).map((s) => ({ ...s })));
  }, [value]);

  useEffect(() => {
    if (!storedStore) return;
    setStoreSections(mergeStoreConfigs(storedStore as StoreSectionConfig[]));
  }, [storedStore]);

  const toggle = (key: HomeSectionKey) => {
    setSections((prev) =>
      prev.map((s) => (s.key === key ? { ...s, enabled: !s.enabled } : s)),
    );
  };

  const moveLegacy = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const patchStore = (key: StoreSectionKey, patch: Partial<StoreSectionConfig>) => {
    setStoreSections((prev) =>
      prev.map((s) => (s.key === key ? { ...s, ...patch } : s)),
    );
  };

  const moveStore = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= storeSections.length) return;
    setStoreSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const dropStore = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    setStoreSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDragIndex(null);
  };

  const handleSaveStore = async () => {
    setSavingStore(true);
    try {
      await saveStoreSections({ sections: storeSections });
      toast.success("تم حفظ أقسام المتجر — الموقع يعكس التغيير فوراً");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSavingStore(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ---- Store sections (the 9 homepage storefront blocks) ---- */}
      <SectionCard
        icon={<LayoutGrid className="size-5" />}
        title="أقسام المتجر"
        description="أقسام المنتجات في الصفحة الرئيسية: أظهر/أخفِ، أعد الترتيب بالسحب، وغيّر العنوان وعدد المنتجات والعلامات التجارية واختر منتجات محددة — تُحفظ في قاعدة البيانات"
      >
        <div className="flex flex-col gap-3">
          {storeSections.map((section, i) => (
            <StoreSectionRow
              key={section.key}
              section={section}
              index={i}
              total={storeSections.length}
              onPatch={patchStore}
              onMove={moveStore}
              onDrop={dropStore}
              onDragStart={setDragIndex}
              allProducts={allProducts}
            />
          ))}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          الترتيب هنا هو ترتيب الظهور في الصفحة الرئيسية. اسحب أي قسم بعلامة{" "}
          <GripVertical className="inline size-3.5 align-[-2px]" /> لإعادة ترتيبه.
        </p>
        <CmsSaveBar saving={savingStore} onSave={() => void handleSaveStore()} />
      </SectionCard>

      {/* ---- Legacy CMS sections (the 3 that remain) ---- */}
      <SectionCard
        icon={<LayoutGrid className="size-5" />}
        title="الأقسام التقليدية"
        description="منتجات مميزة، أحدث المنتجات والأكثر مبيعاً — أظهر/أخفِ وأعد الترتيب"
      >
        <div className="flex flex-col gap-3">
          {sections.map((section, i) => {
            const Icon = SECTION_ICONS[section.key] ?? Package;
            return (
              <div
                key={section.key}
                className="flex items-center gap-3 rounded-2xl border border-ink/8 bg-white p-3.5 shadow-soft transition-all hover:border-brand/25"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand-deep">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display truncate text-sm font-extrabold text-ink">
                    {section.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {section.enabled ? "ظاهر في الصفحة الرئيسية" : "مخفي حالياً"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveLegacy(i, -1)}
                    disabled={i === 0}
                    className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
                    aria-label="تحريك لأعلى"
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLegacy(i, 1)}
                    disabled={i === sections.length - 1}
                    className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
                    aria-label="تحريك لأسفل"
                  >
                    <ArrowDown className="size-4" />
                  </button>
                  <Switch
                    checked={section.enabled}
                    onCheckedChange={() => toggle(section.key)}
                    aria-label={`تفعيل ${section.label}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <CmsSaveBar saving={saving} onSave={() => void save({ sections })} />
      </SectionCard>
    </div>
  );
}

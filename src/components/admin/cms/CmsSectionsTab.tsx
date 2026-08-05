import { Switch } from "@/components/ui/switch";
import {
  CMS_DEFAULTS,
  type CmsHomeSections,
  type HomeSectionKey,
} from "@/convex/cmsDefaults";
import { useCmsSection } from "@/lib/cms-utils";
import {
  ArrowDown,
  ArrowUp,
  Boxes,
  Flame,
  LayoutGrid,
  Megaphone,
  Package,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { CmsSaveBar, SectionCard } from "./CmsShared";

const SECTION_ICONS: Record<HomeSectionKey, LucideIcon> = {
  featured: Sparkles,
  newProducts: Package,
  bestSellers: Flame,
  categories: Boxes,
  offers: Megaphone,
};

export default function CmsSectionsTab() {
  const { value, save, saving } = useCmsSection("homeSections");
  const [sections, setSections] = useState<CmsHomeSections["sections"]>([
    ...CMS_DEFAULTS.homeSections.sections,
  ]);

  useEffect(() => {
    const next = ((value as CmsHomeSections) ?? CMS_DEFAULTS.homeSections).sections;
    setSections(next.map((s) => ({ ...s })));
  }, [value]);

  const toggle = (key: HomeSectionKey) => {
    setSections((prev) =>
      prev.map((s) => (s.key === key ? { ...s, enabled: !s.enabled } : s)),
    );
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  return (
    <SectionCard
      icon={<LayoutGrid className="size-5" />}
      title="أقسام الصفحة الرئيسية"
      description="أظهر أو أخفِ الأقسام وأعد ترتيبها بالسحب والضغط — الترتيب هنا هو ترتيب الظهور"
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
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
                  aria-label="تحريك لأعلى"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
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
  );
}

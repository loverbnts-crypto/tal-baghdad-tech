import {
  CMS_DEFAULTS,
  type CmsHero,
  type CmsSeo,
  type CmsSettings,
} from "@/convex/cmsDefaults";
import { cmsInputClass, cmsTextareaClass, useCmsSection } from "@/lib/cms-utils";
import { Link as LinkIcon, Palette, Search, Sparkles, Type } from "lucide-react";
import { useEffect, useState } from "react";
import { CmsImageField, CmsSaveBar, SectionCard } from "./CmsShared";

/* ------------------------------------------------------------------ */
/*  Settings — site name, logo, favicon, brand colors                  */
/* ------------------------------------------------------------------ */

export function SettingsTab() {
  const { value, save, saving } = useCmsSection("settings");
  const [form, setForm] = useState<CmsSettings>({ ...CMS_DEFAULTS.settings });

  useEffect(() => {
    setForm((value as CmsSettings) ?? CMS_DEFAULTS.settings);
  }, [value]);

  return (
    <SectionCard
      icon={<Palette className="size-5" />}
      title="الإعدادات العامة"
      description="اسم المتجر، الشعار، الأيقونة وألوان العلامة التجارية"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            اسم المتجر
          </span>
          <input
            value={form.siteName}
            onChange={(e) => setForm((f) => ({ ...f, siteName: e.target.value }))}
            className={cmsInputClass}
            placeholder="تل بغداد"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            الشعار النصي (السطر الثاني)
          </span>
          <input
            value={form.tagline}
            onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
            className={cmsInputClass}
            placeholder="للتقنيات الحديثة"
          />
        </label>
        <CmsImageField
          label="شعار الموقع"
          hint="يظهر في شريط التنقل والتذييل — يوصى بخلفية شفافة"
          value={form.logo}
          onChange={(logo) => setForm((f) => ({ ...f, logo }))}
        />
        <CmsImageField
          label="الأيقونة (Favicon)"
          hint="الأيقونة الصغيرة بجانب عنوان التبويب"
          value={form.favicon}
          onChange={(favicon) => setForm((f) => ({ ...f, favicon }))}
        />
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            اللون الأساسي
          </span>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={form.primaryColor}
              onChange={(e) =>
                setForm((f) => ({ ...f, primaryColor: e.target.value }))
              }
              className="size-11 shrink-0 cursor-pointer rounded-xl border border-ink/10 bg-white p-1 shadow-soft"
            />
            <input
              value={form.primaryColor}
              onChange={(e) =>
                setForm((f) => ({ ...f, primaryColor: e.target.value }))
              }
              className={cmsInputClass}
              dir="ltr"
            />
          </div>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            اللون الثانوي
          </span>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={form.secondaryColor}
              onChange={(e) =>
                setForm((f) => ({ ...f, secondaryColor: e.target.value }))
              }
              className="size-11 shrink-0 cursor-pointer rounded-xl border border-ink/10 bg-white p-1 shadow-soft"
            />
            <input
              value={form.secondaryColor}
              onChange={(e) =>
                setForm((f) => ({ ...f, secondaryColor: e.target.value }))
              }
              className={cmsInputClass}
              dir="ltr"
            />
          </div>
        </label>
      </div>
      <CmsSaveBar saving={saving} onSave={() => void save(form)} />
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero — headline, subline, paragraph, CTA and hero image            */
/* ------------------------------------------------------------------ */

export function HeroTab() {
  const { value, save, saving } = useCmsSection("hero");
  const [form, setForm] = useState<CmsHero>({ ...CMS_DEFAULTS.hero });

  useEffect(() => {
    setForm((value as CmsHero) ?? CMS_DEFAULTS.hero);
  }, [value]);

  return (
    <SectionCard
      icon={<Sparkles className="size-5" />}
      title="القسم الرئيسي (Hero)"
      description="العنوان والنصوص وزر الإجراء والصورة الظاهرة في أعلى الصفحة الرئيسية"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            الشارة العلوية
          </span>
          <input
            value={form.badge}
            onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}
            className={cmsInputClass}
            placeholder="وكيل معتمد لأشهر الماركات العالمية"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            العنوان الرئيسي
          </span>
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className={cmsInputClass}
            placeholder="تل بغداد"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            السطر الثاني (بلون مميز)
          </span>
          <input
            value={form.subtitle}
            onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
            className={cmsInputClass}
            placeholder="للتقنيات الحديثة"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            النص التعريفي
          </span>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            className={cmsTextareaClass}
            placeholder="أحدث الهواتف واللابتوبات…"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            نص زر الإجراء
          </span>
          <input
            value={form.ctaText}
            onChange={(e) => setForm((f) => ({ ...f, ctaText: e.target.value }))}
            className={cmsInputClass}
            placeholder="تصفح المنتجات"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink/70">
            <LinkIcon className="size-3 text-brand-deep" />
            رابط زر الإجراء
          </span>
          <input
            value={form.ctaLink}
            dir="ltr"
            onChange={(e) => setForm((f) => ({ ...f, ctaLink: e.target.value }))}
            className={cmsInputClass}
            placeholder="#products أو https://…"
          />
        </label>
        <CmsImageField
          className="sm:col-span-2"
          label="صورة القسم الرئيسي"
          hint="إن تُركت فارغة يظهر شعار المتجر على المنصة"
          value={form.heroImage}
          onChange={(heroImage) => setForm((f) => ({ ...f, heroImage }))}
        />
      </div>
      <CmsSaveBar saving={saving} onSave={() => void save(form)} />
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ */
/*  SEO — meta title, description, keywords, open-graph image          */
/* ------------------------------------------------------------------ */

export function SeoTab() {
  const { value, save, saving } = useCmsSection("seo");
  const [form, setForm] = useState<CmsSeo>({ ...CMS_DEFAULTS.seo });

  useEffect(() => {
    setForm((value as CmsSeo) ?? CMS_DEFAULTS.seo);
  }, [value]);

  return (
    <SectionCard
      icon={<Search className="size-5" />}
      title="تحسين محركات البحث (SEO)"
      description="العنوان والوصف والكلمات المفتاحية لمحركات البحث"
    >
      <div className="grid gap-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            عنوان الصفحة (Meta Title)
          </span>
          <input
            value={form.metaTitle}
            onChange={(e) =>
              setForm((f) => ({ ...f, metaTitle: e.target.value }))
            }
            className={cmsInputClass}
            placeholder="تل بغداد للتقنيات الحديثة…"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            وصف الصفحة (Meta Description)
          </span>
          <textarea
            rows={3}
            value={form.metaDescription}
            onChange={(e) =>
              setForm((f) => ({ ...f, metaDescription: e.target.value }))
            }
            className={cmsTextareaClass}
            placeholder="متجر تل بغداد في كربلاء…"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            الكلمات المفتاحية
          </span>
          <input
            value={form.keywords}
            onChange={(e) =>
              setForm((f) => ({ ...f, keywords: e.target.value }))
            }
            className={cmsInputClass}
            placeholder="متجر الكترونيات كربلاء, هواتف اصلية…"
          />
        </label>
        <CmsImageField
          label="صورة المشاركة (Open Graph)"
          hint="الصورة التي تظهر عند مشاركة الموقع على فيسبوك وواتساب"
          value={form.ogImage}
          onChange={(ogImage) => setForm((f) => ({ ...f, ogImage }))}
        />
      </div>
      <CmsSaveBar saving={saving} onSave={() => void save(form)} />
    </SectionCard>
  );
}

export { Type as BrandTypeIcon };

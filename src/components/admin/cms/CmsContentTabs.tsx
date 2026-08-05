import {
  CMS_DEFAULTS,
  type CmsAbout,
  type CmsContact,
  type CmsFooter,
  type CmsFooterLink,
  type CmsSocial,
} from "@/convex/cmsDefaults";
import { cmsInputClass, cmsTextareaClass, useCmsSection } from "@/lib/cms-utils";
import {
  BookOpenText,
  Building2,
  Facebook,
  Instagram,
  Music2,
  Phone,
  Plus,
  Send,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { CmsSaveBar, SectionCard } from "./CmsShared";

/* ------------------------------------------------------------------ */
/*  About — description, history, mission, vision                      */
/* ------------------------------------------------------------------ */

export function AboutTab() {
  const { value, save, saving } = useCmsSection("about");
  const [form, setForm] = useState<CmsAbout>({ ...CMS_DEFAULTS.about });

  useEffect(() => {
    setForm((value as CmsAbout) ?? CMS_DEFAULTS.about);
  }, [value]);

  const fields: { key: keyof CmsAbout; label: string; rows: number }[] = [
    { key: "description", label: "نبذة عن المتجر", rows: 4 },
    { key: "history", label: "تاريخ المتجر", rows: 5 },
    { key: "mission", label: "رسالتنا", rows: 4 },
    { key: "vision", label: "رؤيتنا", rows: 4 },
  ];

  return (
    <SectionCard
      icon={<Building2 className="size-5" />}
      title="من نحن"
      description="نبذة المتجر، التاريخ، الرسالة والرؤية"
    >
      <div className="grid gap-4">
        {fields.map((f) => (
          <label key={f.key} className="block">
            <span className="mb-1.5 block text-xs font-bold text-ink/70">
              {f.label}
            </span>
            <textarea
              rows={f.rows}
              value={form[f.key]}
              onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
              className={cmsTextareaClass}
            />
          </label>
        ))}
      </div>
      <CmsSaveBar saving={saving} onSave={() => void save(form)} />
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Contact — phones, whatsapp, email, address, hours, maps            */
/* ------------------------------------------------------------------ */

export function ContactTab() {
  const { value, save, saving } = useCmsSection("contact");
  const [form, setForm] = useState<CmsContact>({ ...CMS_DEFAULTS.contact });

  useEffect(() => {
    setForm((value as CmsContact) ?? CMS_DEFAULTS.contact);
  }, [value]);

  const setPhone = (i: number, phone: string) => {
    setForm((f) => {
      const phones = [...f.phones];
      phones[i] = phone;
      return { ...f, phones };
    });
  };

  return (
    <SectionCard
      icon={<Phone className="size-5" />}
      title="معلومات التواصل"
      description="الأرقام والعنوان والواتساب وخرائط جوجل"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            أرقام الهاتف
          </span>
          <div className="flex flex-col gap-2">
            {form.phones.map((phone, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(i, e.target.value)}
                  className={cmsInputClass}
                  placeholder="07701234567"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      phones: f.phones.filter((_, j) => j !== i),
                    }))
                  }
                  disabled={form.phones.length <= 1}
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-ink/10 bg-white text-brand/70 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
                  aria-label="حذف الرقم"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, phones: [...f.phones, ""] }))}
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-brand/30 bg-brand/5 px-4 py-2 text-xs font-bold text-brand transition-all hover:border-brand hover:bg-brand hover:text-white"
            >
              <Plus className="size-3.5" />
              إضافة رقم
            </button>
          </div>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            رقم الواتساب (دولي — 964)
          </span>
          <input
            dir="ltr"
            value={form.whatsapp}
            onChange={(e) =>
              setForm((f) => ({ ...f, whatsapp: e.target.value }))
            }
            className={cmsInputClass}
            placeholder="9647736317779"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            البريد الإلكتروني
          </span>
          <input
            dir="ltr"
            value={form.email ?? ""}
            onChange={(e) =>
              setForm((f) => ({ ...f, email: e.target.value }))
            }
            className={cmsInputClass}
            placeholder="info@telbaghdad.com"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            العنوان
          </span>
          <input
            value={form.address}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            className={cmsInputClass}
            placeholder="كربلاء - شارع النقيب…"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            ساعات الدوام
          </span>
          <input
            value={form.hours}
            onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))}
            className={cmsInputClass}
            placeholder="السبت - الخميس: 9:00 صباحاً - 10:00 مساءً"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            رابط موقع خرائط جوجل
          </span>
          <input
            dir="ltr"
            value={form.mapsLink}
            onChange={(e) =>
              setForm((f) => ({ ...f, mapsLink: e.target.value }))
            }
            className={cmsInputClass}
            placeholder="https://maps.app.goo.gl/…"
          />
        </label>
      </div>
      <CmsSaveBar saving={saving} onSave={() => void save(form)} />
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Social — facebook, instagram, tiktok, telegram                     */
/* ------------------------------------------------------------------ */

export function SocialTab() {
  const { value, save, saving } = useCmsSection("social");
  const [form, setForm] = useState<CmsSocial>({ ...CMS_DEFAULTS.social });

  useEffect(() => {
    setForm((value as CmsSocial) ?? CMS_DEFAULTS.social);
  }, [value]);

  const links: { key: keyof CmsSocial; label: string; icon: React.ReactNode }[] = [
    { key: "facebook", label: "فيسبوك", icon: <Facebook className="size-4" /> },
    { key: "instagram", label: "انستغرام", icon: <Instagram className="size-4" /> },
    { key: "tiktok", label: "تيك توك", icon: <Music2 className="size-4" /> },
    { key: "telegram", label: "تيليغرام", icon: <Send className="size-4" /> },
  ];

  return (
    <SectionCard
      icon={<Share2 className="size-5" />}
      title="وسائل التواصل الاجتماعي"
      description="روابط صفحاتك على الشبكات الاجتماعية"
    >
      <div className="grid gap-4">
        {links.map((link) => (
          <label key={link.key} className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink/70">
              {link.icon}
              {link.label}
            </span>
            <input
              dir="ltr"
              value={form[link.key] ?? ""}
              onChange={(e) =>
                setForm((f) => ({ ...f, [link.key]: e.target.value || undefined }))
              }
              className={cmsInputClass}
              placeholder="https://…"
            />
          </label>
        ))}
      </div>
      <CmsSaveBar saving={saving} onSave={() => void save(form)} />
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Footer — copyright + quick links                                   */
/* ------------------------------------------------------------------ */

export function FooterTab() {
  const { value, save, saving } = useCmsSection("footer");
  const [form, setForm] = useState<CmsFooter>({
    ...CMS_DEFAULTS.footer,
    quickLinks: CMS_DEFAULTS.footer.quickLinks.map((l) => ({ ...l })),
  });

  useEffect(() => {
    const next = (value as CmsFooter) ?? CMS_DEFAULTS.footer;
    setForm({ ...next, quickLinks: next.quickLinks.map((l) => ({ ...l })) });
  }, [value]);

  const setLink = (i: number, patch: Partial<CmsFooterLink>) => {
    setForm((f) => {
      const quickLinks = f.quickLinks.map((l, j) => (j === i ? { ...l, ...patch } : l));
      return { ...f, quickLinks };
    });
  };

  return (
    <SectionCard
      icon={<BookOpenText className="size-5" />}
      title="التذييل (Footer)"
      description="سطر الحقوق وروابط سريعة أسفل الموقع"
    >
      <div className="grid gap-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            سطر الحقوق
          </span>
          <input
            value={form.copyright}
            onChange={(e) => setForm((f) => ({ ...f, copyright: e.target.value }))}
            className={cmsInputClass}
            placeholder="تل بغداد للتقنيات الحديثة — جميع الحقوق محفوظة"
          />
        </label>
        <div>
          <span className="mb-1.5 block text-xs font-bold text-ink/70">
            الروابط السريعة
          </span>
          <div className="flex flex-col gap-2">
            {form.quickLinks.map((link, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input
                  value={link.label}
                  onChange={(e) => setLink(i, { label: e.target.value })}
                  className={cmsInputClass}
                  placeholder="اسم الرابط"
                />
                <input
                  dir="ltr"
                  value={link.href}
                  onChange={(e) => setLink(i, { href: e.target.value })}
                  className={cmsInputClass}
                  placeholder="#products"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      quickLinks: f.quickLinks.filter((_, j) => j !== i),
                    }))
                  }
                  className="flex size-11 items-center justify-center rounded-xl border border-ink/10 bg-white text-brand/70 shadow-soft transition-colors hover:border-brand/40 hover:text-brand"
                  aria-label="حذف الرابط"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setForm((f) => ({
                  ...f,
                  quickLinks: [...f.quickLinks, { label: "", href: "" }],
                }))
              }
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-brand/30 bg-brand/5 px-4 py-2 text-xs font-bold text-brand transition-all hover:border-brand hover:bg-brand hover:text-white"
            >
              <Plus className="size-3.5" />
              إضافة رابط
            </button>
          </div>
        </div>
      </div>
      <CmsSaveBar saving={saving} onSave={() => void save(form)} />
    </SectionCard>
  );
}

export { Users as ContentUsersIcon };

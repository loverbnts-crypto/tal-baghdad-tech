import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS, type CmsContact, type CmsSocial } from "@/convex/cmsDefaults";
import { useMutation, useQuery } from "convex/react";
import {
  Facebook,
  Instagram,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Music2,
  Phone,
  Clock,
  Send,
  CheckCircle2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FadeUp, SectionHeading } from "./Section";

const waLinkFor = (whatsapp: string, text: string) =>
  `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`;

interface FormState {
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
}

const EMPTY: FormState = { name: "", phone: "", email: "", subject: "", message: "" };

function normalizePhone(raw: string): string {
  let p = raw.replace(/[^\d]/g, "");
  if (p.startsWith("964")) p = `0${p.slice(3)}`;
  return p;
}

function ContactForm() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const sendInquiry = useMutation(api.inquiries.create);

  const set = (key: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.name.trim().length < 3) next.name = "يرجى إدخال الاسم الكامل";
    if (!/^0\d{9,10}$/.test(normalizePhone(form.phone)))
      next.phone = "رقم غير صحيح — مثال: 07701234567";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email))
      next.email = "بريد إلكتروني غير صحيح";
    if (!form.subject.trim()) next.subject = "يرجى إدخال الموضوع";
    if (form.message.trim().length < 5) next.message = "يرجى كتابة رسالتك";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast.error("يرجى استكمال البيانات المطلوبة");
      return;
    }
    setSending(true);
    try {
      await sendInquiry({
        name: form.name.trim(),
        phone: normalizePhone(form.phone),
        email: form.email.trim() || undefined,
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setSent(true);
      toast.success("تم إرسال رسالتك بنجاح — سنرد عليك قريباً");
    } catch (error) {
      const data = (error as { data?: unknown } | null)?.data;
      const message =
        typeof data === "string" && data.length > 0
          ? data
          : "تعذر إرسال الرسالة، حاول مرة أخرى";
      toast.error(message);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <FadeUp className="lg:col-span-3">
        <div className="flex h-full min-h-[380px] flex-col items-center justify-center gap-5 rounded-3xl border border-emerald-600/20 bg-emerald-600/5 p-10 text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-600">
            <CheckCircle2 className="size-10" />
          </span>
          <div>
            <h3 className="font-display text-2xl font-extrabold text-ink">
              وصلتنا رسالتك!
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink/60">
              شكراً لتواصلك مع تل بغداد — سيقوم فريقنا بمراجعة رسالتك والرد
              عليك في أقرب وقت.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setForm(EMPTY);
            }}
            className="mt-2 rounded-full border border-ink/10 bg-white px-6 py-2.5 text-sm font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
          >
            إرسال رسالة أخرى
          </button>
        </div>
      </FadeUp>
    );
  }

  return (
    <FadeUp delay={0.15} className="lg:col-span-3">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex h-full flex-col gap-5 rounded-3xl border border-ink/5 bg-white p-6 shadow-lift sm:p-8"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <MessageSquareText className="size-5" />
          </span>
          <div>
            <h3 className="font-display text-lg font-extrabold text-ink">
              أرسل لنا استفسارك
            </h3>
            <p className="text-xs text-ink/50">
              نرد عادةً خلال ساعات العمل — الرسالة تصل مباشرة إلى فريقنا.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ct-name" className="mb-1.5 block text-xs font-bold text-ink/70">
              الاسم الكامل *
            </label>
            <input
              id="ct-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="مثال: علي حسين"
              className={`h-11 w-full rounded-2xl border bg-white px-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15 ${
                errors.name ? "border-brand/60 ring-2 ring-brand/15" : "border-ink/10"
              }`}
            />
            {errors.name && (
              <p className="mt-1 text-[11px] font-semibold text-brand">{errors.name}</p>
            )}
          </div>
          <div>
            <label htmlFor="ct-phone" className="mb-1.5 block text-xs font-bold text-ink/70">
              رقم الهاتف *
            </label>
            <input
              id="ct-phone"
              dir="ltr"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              placeholder="07701234567"
              className={`h-11 w-full rounded-2xl border bg-white px-4 text-end text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15 ${
                errors.phone ? "border-brand/60 ring-2 ring-brand/15" : "border-ink/10"
              }`}
            />
            {errors.phone && (
              <p className="mt-1 text-[11px] font-semibold text-brand">{errors.phone}</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ct-email" className="mb-1.5 block text-xs font-bold text-ink/70">
              البريد الإلكتروني <span className="font-normal text-ink/40">(اختياري)</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink/30" />
              <input
                id="ct-email"
                dir="ltr"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="example@email.com"
                className={`h-11 w-full rounded-2xl border bg-white pr-11 pl-4 text-end text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15 ${
                  errors.email ? "border-brand/60 ring-2 ring-brand/15" : "border-ink/10"
                }`}
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-[11px] font-semibold text-brand">{errors.email}</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ct-subject" className="mb-1.5 block text-xs font-bold text-ink/70">
              الموضوع *
            </label>
            <input
              id="ct-subject"
              value={form.subject}
              onChange={(e) => set("subject", e.target.value)}
              placeholder="مثال: استفسار عن توفر منتج"
              className={`h-11 w-full rounded-2xl border bg-white px-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15 ${
                errors.subject ? "border-brand/60 ring-2 ring-brand/15" : "border-ink/10"
              }`}
            />
            {errors.subject && (
              <p className="mt-1 text-[11px] font-semibold text-brand">{errors.subject}</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ct-message" className="mb-1.5 block text-xs font-bold text-ink/70">
              الرسالة *
            </label>
            <textarea
              id="ct-message"
              rows={5}
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
              placeholder="اكتب تفاصيل استفسارك هنا…"
              className={`w-full resize-none rounded-2xl border bg-white p-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15 ${
                errors.message ? "border-brand/60 ring-2 ring-brand/15" : "border-ink/10"
              }`}
            />
            {errors.message && (
              <p className="mt-1 text-[11px] font-semibold text-brand">{errors.message}</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={sending}
          className="btn-shine group inline-flex items-center justify-center gap-2 rounded-full bg-brand px-8 py-3.5 text-sm font-bold text-white shadow-brand transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.98] disabled:opacity-60"
        >
          {sending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              جارٍ الإرسال…
            </>
          ) : (
            <>
              <Send className="size-4 transition-transform duration-300 group-hover:-translate-x-1 group-hover:translate-y-0.5" />
              إرسال الرسالة
            </>
          )}
        </button>
      </form>
    </FadeUp>
  );
}

export default function Contact() {
  const content = useQuery(api.cms.publicContent);
  const contact: CmsContact = content?.contact ?? CMS_DEFAULTS.contact;
  const social: CmsSocial = content?.social ?? CMS_DEFAULTS.social;

  const phone = contact.phones[0] ?? CMS_DEFAULTS.contact.phones[0];

  const channels = [
    {
      icon: Phone,
      label: "اتصل بنا",
      value: phone,
      href: `tel:+${phone}`,
      accent: true,
    },
    {
      icon: MessageCircle,
      label: "واتساب",
      value: "رد فوري خلال ساعات العمل",
      href: waLinkFor(contact.whatsapp, "مرحباً تل بغداد، أريد الاستفسار عن منتج"),
      accent: false,
    },
    social.facebook && {
      icon: Facebook,
      label: "فيسبوك",
      value: "تابعنا لآخر العروض",
      href: social.facebook,
      accent: false,
    },
    social.instagram && {
      icon: Instagram,
      label: "انستغرام",
      value: "صور المنتجات الجديدة",
      href: social.instagram,
      accent: false,
    },
    social.tiktok && {
      icon: Music2,
      label: "تيك توك",
      value: "مقاطع المنتجات الحصرية",
      href: social.tiktok,
      accent: false,
    },
    contact.email && {
      icon: Mail,
      label: "البريد الإلكتروني",
      value: contact.email,
      href: `mailto:${contact.email}`,
      accent: false,
    },
  ].filter(Boolean) as {
    icon: typeof Phone;
    label: string;
    value: string;
    href: string;
    accent: boolean;
  }[];

  return (
    <section id="contact" className="bg-white py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="تواصل معنا"
          title={
            <>
              نحن هنا <span className="text-brand-grad">لخدمتك دائماً</span>
            </>
          }
          subtitle="زرنا في متجرنا أو تواصل معنا عبر القنوات المتاحة — فريقنا جاهز للإجابة على استفساراتك."
        />

        <div className="grid gap-8 lg:grid-cols-5">
          {/* Channels */}
          <div className="flex flex-col gap-4 lg:col-span-2">
            <FadeUp>
              <div className="rounded-3xl border border-ink/5 bg-mist p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white shadow-brand">
                    <MapPin className="size-5" />
                  </span>
                  <div>
                    <p className="font-display text-base font-extrabold text-ink">عنوان المتجر</p>
                    <p className="mt-0.5 text-sm text-ink/60">{contact.address}</p>
                  </div>
                </div>
                <div className="mt-5 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-soft">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold-deep">
                    <Clock className="size-5" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-ink">ساعات الدوام</p>
                    <p className="mt-0.5 text-xs text-ink/55">{contact.hours}</p>
                  </div>
                </div>
                <a
                  href={contact.mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 flex items-center justify-center gap-2 rounded-full border border-ink/10 bg-white py-3 text-sm font-semibold text-ink transition-all hover:border-brand/40 hover:text-brand-deep"
                >
                  <MapPin className="size-4" />
                  احصل على الاتجاهات على خرائط جوجل
                </a>
              </div>
            </FadeUp>

            <div className="grid gap-4 sm:grid-cols-2">
              {channels.map((ch, i) => (
                <FadeUp key={ch.label} delay={0.1 + i * 0.06}>
                  <a
                    href={ch.href}
                    target={ch.href.startsWith("http") ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    className={`group flex h-full flex-col gap-3 rounded-3xl border p-5 transition-all duration-300 hover:-translate-y-1.5 ${
                      ch.accent
                        ? "border-brand/25 bg-brand/5 hover:shadow-brand"
                        : "border-ink/5 bg-mist hover:border-gold/50 hover:shadow-soft"
                    }`}
                  >
                    <span className="flex size-11 items-center justify-center rounded-xl bg-brand/10 text-brand-deep transition-all duration-300 group-hover:bg-brand group-hover:text-white group-hover:shadow-brand">
                      <ch.icon className="size-5" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-extrabold text-ink">{ch.label}</p>
                      <p className="mt-0.5 text-xs text-ink/55" dir="ltr">
                        {ch.value}
                      </p>
                    </div>
                  </a>
                </FadeUp>
              ))}
            </div>
          </div>

          {/* Contact form (saves to Convex) */}
          <ContactForm />
        </div>
      </div>
    </section>
  );
}

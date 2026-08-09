import { api } from "@/convex/_generated/api";
import {
  CMS_DEFAULTS,
  POLICY_KEYS,
  POLICY_META,
  type CmsSettings,
} from "@/convex/cmsDefaults";
import { useQuery } from "convex/react";
import { STORE_CATEGORY_LINKS } from "@/lib/storefront";
import {
  BadgeCheck,
  Clock,
  Facebook,
  Headset,
  Instagram,
  MapPin,
  MessageCircle,
  Music2,
  Phone,
  Send,
  ShieldCheck,
  Tag,
  Truck,
  Zap,
} from "lucide-react";
import { Link } from "react-router";

const TRUST_BADGES = [
  { icon: BadgeCheck, label: "منتجات أصلية 100٪" },
  { icon: ShieldCheck, label: "ضمان رسمي" },
  { icon: Tag, label: "أفضل الأسعار" },
  { icon: Headset, label: "خدمة ما بعد البيع" },
  { icon: Truck, label: "شحن إلى جميع المحافظات" },
  { icon: Zap, label: "توصيل سريع داخل كربلاء" },
];

const waLinkFor = (whatsapp: string, text: string) =>
  `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`;

export default function Footer() {
  const content = useQuery(api.cms.publicContent);

  const settings: CmsSettings = content?.settings ?? CMS_DEFAULTS.settings;
  const about = content?.about ?? CMS_DEFAULTS.about;
  const contact = content?.contact ?? CMS_DEFAULTS.contact;
  const social = content?.social ?? CMS_DEFAULTS.social;
  const footer = content?.footer ?? CMS_DEFAULTS.footer;

  const logoUrl = settings.logo?.url || "/logo.png";
  const siteName = settings.siteName || CMS_DEFAULTS.settings.siteName;
  const tagline = settings.tagline || CMS_DEFAULTS.settings.tagline;

  const socialLinks = [
    social.facebook && { icon: Facebook, href: social.facebook, label: "فيسبوك" },
    social.instagram && { icon: Instagram, href: social.instagram, label: "انستغرام" },
    social.tiktok && { icon: Music2, href: social.tiktok, label: "تيك توك" },
    social.telegram && { icon: Send, href: social.telegram, label: "تيليغرام" },
    { icon: MessageCircle, href: waLinkFor(contact.whatsapp, "مرحباً تل بغداد 👋"), label: "واتساب" },
    contact.phones[0] && { icon: Phone, href: `tel:+${contact.phones[0]}`, label: "اتصال" },
  ].filter(Boolean) as { icon: typeof Facebook; href: string; label: string }[];

  const quickLinks =
    footer.quickLinks.length > 0
      ? footer.quickLinks
      : CMS_DEFAULTS.footer.quickLinks;

  return (
    <footer className="relative overflow-hidden bg-white text-ink">
      {/* Red gradient top line */}
      <div className="bg-brand-gold-grad absolute inset-x-0 top-0 h-1" />

      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-20 left-1/3 h-56 w-56 rounded-full bg-brand/6 blur-[100px]" />
        <div className="absolute bottom-0 right-1/5 h-56 w-56 rounded-full bg-gold/12 blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pt-16 pb-8 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="lg:col-span-1">
            <a href="#home" className="flex items-center gap-2.5">
              <img
                src={logoUrl}
                alt={siteName}
                className="size-12 shrink-0 rounded-full object-contain shadow-soft ring-1 ring-gold/40"
              />
              <span className="leading-tight">
                <span className="font-display block text-lg font-extrabold text-brand-deep">{siteName}</span>
                <span className="block text-[10px] font-medium tracking-widest text-gold-deep">
                  {tagline}
                </span>
              </span>
            </a>
            <p className="mt-5 text-sm leading-relaxed text-ink/55">
              {about.description}
            </p>
            {/* Social icons — wrap on narrow phones so they never overflow */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {socialLinks.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/60 shadow-soft transition-all hover:-translate-y-0.5 hover:border-gold hover:text-gold-deep hover:shadow-gold"
                >
                  <s.icon className="size-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="font-display flex items-center gap-2 text-sm font-extrabold tracking-wide text-ink">
              <span className="h-3.5 w-1 rounded-full bg-brand" />
              روابط سريعة
            </h3>
            <ul className="mt-5 space-y-3">
              {quickLinks.map((l) => (
                <li key={`${l.label}-${l.href}`}>
                  <a
                    href={l.href}
                    className="group inline-flex items-center gap-2 text-sm text-ink/55 transition-colors hover:text-brand-deep"
                  >
                    <span className="h-px w-3 bg-brand/50 transition-all duration-300 group-hover:w-5 group-hover:bg-gold" />
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories — the four canonical store sections, always shown
              even when a section has no products yet, each linking
              straight to its own homepage section. */}
          <div>
            <h3 className="font-display flex items-center gap-2 text-sm font-extrabold tracking-wide text-ink">
              <span className="h-3.5 w-1 rounded-full bg-brand" />
              الأقسام
            </h3>
            <ul className="mt-5 space-y-3">
              {STORE_CATEGORY_LINKS.map((c) => (
                <li key={c.href}>
                  <a
                    href={c.href}
                    className="group inline-flex items-center gap-2 text-sm text-ink/55 transition-colors hover:text-brand-deep"
                  >
                    <span className="h-px w-3 bg-brand/50 transition-all duration-300 group-hover:w-5 group-hover:bg-gold" />
                    {c.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact + working hours */}
          <div>
            <h3 className="font-display flex items-center gap-2 text-sm font-extrabold tracking-wide text-ink">
              <span className="h-3.5 w-1 rounded-full bg-brand" />
              تواصل معنا
            </h3>
            <ul className="mt-5 space-y-4">
              <li className="flex items-start gap-3 text-sm text-ink/55">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/8 text-brand-deep">
                  <MapPin className="size-4" />
                </span>
                {contact.address}
              </li>
              {contact.phones.map((phone) => (
                <li key={phone} className="flex items-center gap-3 text-sm text-ink/55">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/8 text-brand-deep">
                    <Phone className="size-4" />
                  </span>
                  <span dir="ltr">{phone}</span>
                </li>
              ))}
              <li className="flex items-start gap-3 text-sm text-ink/55">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gold/15 text-gold-deep">
                  <Clock className="size-4" />
                </span>
                <span>
                  <span className="block font-semibold text-ink/80">ساعات الدوام</span>
                  {contact.hours}
                </span>
              </li>
            </ul>
            <a
              href={waLinkFor(contact.whatsapp, "أرغب بالاستفسار")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-shine mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-95"
            >
              <MessageCircle className="size-4" />
              راسلنا على واتساب
            </a>
          </div>
        </div>

        {/* Trust badges strip */}
        <div className="mt-12 grid grid-cols-2 gap-3 rounded-2xl border border-ink/5 bg-mist p-5 sm:grid-cols-3 lg:grid-cols-6">
          {TRUST_BADGES.map((b) => (
            <div key={b.label} className="flex items-center justify-center gap-2.5 text-center">
              <b.icon className="size-5 shrink-0 text-gold-deep" />
              <span className="text-xs font-semibold text-ink/70">{b.label}</span>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-ink/10 pt-7 sm:flex-row">
          <p className="text-center text-xs text-ink/45">
            © {new Date().getFullYear()} {footer.copyright}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-ink/45">
            صُنع بكل <span className="text-brand">♥</span> في كربلاء
          </p>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2" aria-label="روابط قانونية">
            <Link to="/auth" className="text-xs text-ink/45 transition-colors hover:text-brand-deep">
              حسابي
            </Link>
            {POLICY_KEYS.map((key) => (
              <Link
                key={key}
                to={`/policy/${key}`}
                className="text-xs text-ink/45 transition-colors hover:text-brand-deep"
              >
                {POLICY_META[key].title}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

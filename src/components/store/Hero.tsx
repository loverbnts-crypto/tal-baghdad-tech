import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS, type CmsContact, type CmsHero } from "@/convex/cmsDefaults";
import { useQuery } from "convex/react";
import { ArrowLeft, BadgeCheck, Headset, ShieldCheck, Sparkles, Tag, Truck, Zap } from "lucide-react";
import { motion } from "framer-motion";

const FEATURES = [
  { icon: BadgeCheck, label: "منتجات أصلية" },
  { icon: Tag, label: "أفضل الأسعار" },
  { icon: Headset, label: "خدمة ما بعد البيع" },
  { icon: Zap, label: "توصيل سريع" },
  { icon: Truck, label: "شحن لجميع المحافظات" },
];

/* Decorative luxury curves — red shape + thin gold line */
function CurveLeft() {
  return (
    <svg
      className="pointer-events-none absolute top-0 left-0 h-full w-[34%] max-w-[480px] min-w-[240px]"
      viewBox="0 0 480 900"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M480 0 C 300 120 400 320 240 470 C 90 610 320 780 120 900"
        stroke="#C62828"
        strokeWidth="46"
        strokeOpacity="0.07"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M480 0 C 300 120 400 320 240 470 C 90 610 320 780 120 900"
        stroke="#D4AF37"
        strokeWidth="1.5"
        strokeOpacity="0.55"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M320 40 C 190 150 270 320 150 450 C 40 570 210 700 90 840"
        stroke="#C62828"
        strokeWidth="2"
        strokeOpacity="0.28"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function CurveRight() {
  return (
    <svg
      className="pointer-events-none absolute top-0 right-0 h-full w-[34%] max-w-[480px] min-w-[240px] -scale-x-100"
      viewBox="0 0 480 900"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M480 0 C 300 120 400 320 240 470 C 90 610 320 780 120 900"
        stroke="#C62828"
        strokeWidth="46"
        strokeOpacity="0.07"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M480 0 C 300 120 400 320 240 470 C 90 610 320 780 120 900"
        stroke="#D4AF37"
        strokeWidth="1.5"
        strokeOpacity="0.55"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M320 40 C 190 150 270 320 150 450 C 40 570 210 700 90 840"
        stroke="#C62828"
        strokeWidth="2"
        strokeOpacity="0.28"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

const waLinkFor = (whatsapp: string, text: string) =>
  `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`;

export default function Hero() {
  const content = useQuery(api.cms.publicContent);
  const hero: CmsHero = content?.hero ?? CMS_DEFAULTS.hero;
  const contact: CmsContact = content?.contact ?? CMS_DEFAULTS.contact;
  const heroImageUrl = hero.heroImage?.url || "/logo.png";
  const isExternalCta = /^https?:\/\//.test(hero.ctaLink);

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-white pt-32 pb-16 sm:pt-40 lg:pb-24"
    >
      {/* Luxury curved red shapes + thin gold lines on both sides */}
      <CurveLeft />
      <CurveRight />

      {/* Soft ambient light */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/2 h-96 w-[820px] -translate-x-1/2 rounded-full bg-brand/6 blur-[140px]" />
        <div className="absolute top-1/3 right-[8%] h-72 w-72 rounded-full bg-gold/12 blur-[120px]" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 sm:px-6 lg:grid-cols-2 lg:gap-6 lg:px-8">
        {/* Headline — first in grid → right side in RTL (desktop) */}
        <div className="text-center order-1 lg:text-start">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-white/80 px-4 py-2 text-sm font-medium text-brand-deep shadow-soft backdrop-blur"
          >
            <Sparkles className="size-4 text-gold-deep" />
            {hero.badge}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="font-display mt-6 text-5xl font-black leading-[1.12] tracking-tight text-ink sm:text-6xl lg:text-[4rem]"
          >
            {hero.title}
            <br />
            <span className="text-brand-grad">{hero.subtitle}</span>
          </motion.h1>

          {/* Brand flourish — red lines, gold diamond */}
          <motion.div
            initial={{ opacity: 0, scaleX: 0 }}
            animate={{ opacity: 1, scaleX: 1 }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-6 flex w-44 items-center gap-2 lg:mx-0"
          >
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-brand/70" />
            <span className="size-2 rotate-45 bg-gold shadow-gold" />
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-brand/70" />
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-ink/60 sm:text-lg lg:mx-0"
          >
            {hero.description}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
          >
            <a
              href={hero.ctaLink}
              target={isExternalCta ? "_blank" : undefined}
              rel={isExternalCta ? "noopener noreferrer" : undefined}
              className="btn-shine inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand px-8 py-4 text-base font-bold text-white shadow-brand transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.97] sm:w-auto"
            >
              {hero.ctaText}
              <ArrowLeft className="size-5 transition-transform duration-300 group-hover:-translate-x-1" />
            </a>
            <a
              href={waLinkFor(contact.whatsapp, "مرحباً تل بغداد، أرغب بالاستفسار عن منتجاتكم")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-brand bg-white px-8 py-4 text-base font-semibold text-brand transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand hover:text-white hover:shadow-brand active:scale-[0.97] sm:w-auto"
            >
              اطلب الآن عبر الواتساب
            </a>
          </motion.div>
        </div>

        {/* Logo on podium — second in grid → left side in RTL (desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-md order-2"
        >
          {/* Podium */}
          <div className="relative">
            {/* Ambient glow behind podium */}
            <div className="pointer-events-none absolute inset-x-0 bottom-24 top-0 -z-10">
              <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/12 blur-[90px]" />
              <div className="absolute left-1/2 top-1/3 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/20 blur-[80px]" />
            </div>

            {/* Hero image — the logo by default, or a CMS-managed image */}
            <img
              src={heroImageUrl}
              alt={hero.title}
              className="animate-float-slow relative z-10 mx-auto w-52 object-contain drop-shadow-[0_28px_38px_rgba(0,0,0,0.28)] sm:w-64 lg:w-72"
              loading="eager"
            />

            {/* White podium with realistic layered shadows */}
            <div className="relative z-0 mx-auto -mt-3 w-[16rem] sm:w-[19rem]">
              {/* Top ellipse */}
              <div className="absolute inset-x-2 top-0 h-7 rounded-[50%] bg-gradient-to-b from-white to-[#f4f4f6] shadow-[inset_0_-6px_12px_rgba(0,0,0,0.06)]" />
              {/* Column */}
              <div className="absolute inset-x-10 top-4 bottom-10 rounded-t-xl bg-gradient-to-b from-white via-[#fafafa] to-[#eef0f2] shadow-[inset_0_-2px_8px_rgba(0,0,0,0.04)]" />
              {/* Base */}
              <div className="absolute inset-x-0 bottom-0 h-12 rounded-t-2xl rounded-b-[3rem] bg-gradient-to-b from-[#f7f7f8] to-white shadow-[0_30px_50px_-18px_rgba(0,0,0,0.35)]" />
              {/* Gold trim */}
              <div className="absolute inset-x-8 bottom-14 h-[3px] rounded-full bg-gradient-to-r from-transparent via-gold/80 to-transparent" />
              {/* Ground shadow */}
              <div className="absolute -bottom-10 left-1/2 h-8 w-4/5 -translate-x-1/2 rounded-[50%] bg-ink/20 blur-2xl" />
            </div>
          </div>

          {/* Floating trust chips around the logo */}
          <div className="glass animate-float absolute -right-4 top-10 z-20 hidden items-center gap-2 rounded-full px-4 py-2 shadow-soft sm:flex lg:-right-10">
            <ShieldCheck className="size-4 text-brand-deep" />
            <span className="text-xs font-bold text-ink">ضمان رسمي سنة</span>
          </div>
          <div className="glass animate-float-delay absolute -left-4 top-1/3 z-20 hidden items-center gap-2 rounded-full px-4 py-2 shadow-soft sm:flex lg:-left-10">
            <BadgeCheck className="size-4 text-gold-deep" />
            <span className="text-xs font-bold text-ink">أصلي 100%</span>
          </div>
        </motion.div>
      </div>

      {/* Floating feature cards under the hero */}
      <motion.div
        initial={{ opacity: 0, y: 34 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-auto mt-16 max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <div className="shadow-lift grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-ink/5 bg-ink/5 sm:grid-cols-3 lg:grid-cols-5">
          {FEATURES.map((f) => (
            <div
              key={f.label}
              className="group flex items-center gap-3 bg-white px-5 py-5 transition-colors duration-300 hover:bg-mist"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-gold-deep ring-1 ring-gold/30 transition-all duration-300 group-hover:scale-110 group-hover:bg-gold-grad group-hover:text-white group-hover:shadow-gold">
                <f.icon className="size-6" strokeWidth={1.9} />
              </span>
              <span className="font-display text-sm font-bold text-ink sm:text-[15px]">
                {f.label}
              </span>
            </div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}

// Hero — the storefront banner carousel (slides + trust strip).
// NOTE: this component was moved into this long-established filename because
// the synced build layer corrupts freshly-created files (HeroSlider.tsx /
// HeroBanner.tsx were never tracked by the Vly asset manifest). The code is
// identical to the previous HeroBanner component.
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  CreditCard,
  Headphones,
  Laptop,
  LifeBuoy,
  MapPin,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Truck,
  Zap,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type TouchEvent,
} from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

const AUTOPLAY_MS = 5000;

type VisualKey =
  | "brand"
  | "phones"
  | "laptops"
  | "installments"
  | "warranty"
  | "delivery";

interface Slide {
  id: string;
  eyebrow: string;
  title: string;
  highlight: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  visual: VisualKey;
  gradient: string;
}

/* Hero slides — the company-brand slide comes first so visitors see the
   store's logo the moment the site loads, then the 5 promo banners.
   Each CTA points at the section/page that matches its topic: the phones
   slide scrolls to the phones grid (#products — that grid keeps the
   canonical `products` anchor), the laptops slide scrolls to #laptops, and
   the delivery slide's «تواصل معنا» scrolls to the contact block (#contact). */
const SLIDES: Slide[] = [
  {
    id: "brand",
    eyebrow: "أهلاً بك في",
    title: "تل بغداد",
    highlight: "للتقنيات الحديثة",
    subtitle:
      "متجرك الأول للإلكترونيات في كربلاء — هواتف، لابتوبات، أجهزة ألعاب وإكسسوارات أصلية 100% بضمان رسمي وأفضل الأسعار.",
    ctaText: "تصفح المنتجات",
    ctaHref: "#products",
    visual: "brand",
    gradient: "linear-gradient(115deg, #1c0808 0%, #6b1515 50%, #c62828 100%)",
  },
  {
    id: "phones",
    eyebrow: "أحدث الإصدارات",
    title: "هواتف ذكية",
    highlight: "بأحدث التقنيات",
    subtitle:
      "آيفون، سامسونج، شاومي وأكثر — أجهزة أصلية 100% بأفضل أسعار السوق وضمان رسمي.",
    ctaText: "تسوق الهواتف",
    ctaHref: "#products",
    visual: "phones",
    gradient: "linear-gradient(115deg, #250d0d 0%, #7f1d1d 48%, #c62828 100%)",
  },
  {
    id: "laptops",
    eyebrow: "قوة الأداء",
    title: "لابتوبات",
    highlight: "لمستقبلك",
    subtitle:
      "أجهزة احترافية للعمل والدراسة والألعاب من أعرق الماركات العالمية، بأحدث المواصفات.",
    ctaText: "تسوق اللابتوبات",
    ctaHref: "#laptops",
    visual: "laptops",
    gradient: "linear-gradient(115deg, #101216 0%, #381416 52%, #a01f1f 100%)",
  },
  {
    id: "installments",
    eyebrow: "خطط مرنة",
    title: "اشترِ الآن",
    highlight: "وقسّط براحة",
    subtitle:
      "خطط تقسيط ميسّرة بدون تعقيدات — ادفع بالدينار العراقي وبأقساط شهرية تناسب ميزانيتك.",
    ctaText: "اعرف المزيد",
    ctaHref: "/installments",
    visual: "installments",
    gradient: "linear-gradient(115deg, #2b2204 0%, #6b5310 48%, #c89b2c 100%)",
  },
  {
    id: "warranty",
    eyebrow: "طمأنينة كاملة",
    title: "ضمان رسمي",
    highlight: "على كل منتج",
    subtitle:
      "جميع الأجهزة مشمولة بضمان الوكيل الرسمي وخدمة ما بعد البيع المعتمدة لدينا.",
    ctaText: "تعرف على الضمان",
    ctaHref: "/warranty",
    visual: "warranty",
    gradient: "linear-gradient(115deg, #1a0909 0%, #641818 50%, #c62828 100%)",
  },
  {
    id: "delivery",
    eyebrow: "نوصل حتى بابك",
    title: "توصيل سريع",
    highlight: "لجميع محافظات العراق",
    subtitle:
      "استلم طلبك داخل كربلاء خلال 24 ساعة، وإلى باقي المحافظات خلال 2-5 أيام عمل.",
    ctaText: "تواصل معنا",
    ctaHref: "#contact",
    visual: "delivery",
    gradient: "linear-gradient(115deg, #0e0e12 0%, #431517 50%, #8a1f1f 100%)",
  },
];

/* Trust strip under the hero — the store's 6 core promises. */
const TRUST = [
  { icon: BadgeCheck, label: "منتجات أصلية" },
  { icon: Tag, label: "أفضل الأسعار" },
  { icon: Headphones, label: "خدمة ما بعد البيع" },
  { icon: Zap, label: "توصيل سريع" },
  { icon: Truck, label: "شحن لجميع المحافظات" },
  { icon: LifeBuoy, label: "دعم فني 24/7" },
];

/* Stacked feature chips on the hero text side — Tel Baghdad's promises.
   They render from sm: up (tablet + desktop) exactly like the approved
   design; only the smallest phones (<640px) hide them so the compact
   slider stays fully inside the viewport. The trust strip directly below
   already carries the same six promises for those phones. */
const HERO_FEATURES = [
  { icon: BadgeCheck, label: "منتجات أصلية" },
  { icon: ShieldCheck, label: "ضمان رسمي" },
  { icon: Tag, label: "أفضل الأسعار" },
  { icon: CreditCard, label: "تقسيط مريح" },
  { icon: Truck, label: "توصيل سريع" },
];

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const slideVariants = {
  enter: (d: number) => ({ opacity: 0, x: d * 64, scale: 0.995 }),
  center: { opacity: 1, x: 0, scale: 1 },
  exit: (d: number) => ({ opacity: 0, x: d * -64, scale: 0.995 }),
};

/* ------------------------------------------------------------------ */
/*  Device visuals (pure CSS — always load, premium & on-brand)        */
/* ------------------------------------------------------------------ */

function BrandVisual() {
  return (
    <div className="relative flex items-center justify-center">
      <div className="absolute size-56 rounded-full bg-gold/25 blur-3xl sm:size-72" />
      <div className="animate-float-slow relative z-10 flex size-48 items-center justify-center rounded-[2rem] border border-white/20 bg-white/95 p-5 shadow-[0_40px_60px_-20px_rgba(0,0,0,0.55)] ring-1 ring-gold/40 sm:size-60 sm:p-7">
        <img
          src="/logo.png"
          alt="تل بغداد للتقنيات الحديثة"
          className="size-full object-contain"
          loading="eager"
        />
      </div>
      <span className="animate-pulse-ring absolute size-52 rounded-full border-2 border-gold/40 sm:size-64" />
      <div className="glass-dark animate-float absolute -top-4 -right-3 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <BadgeCheck className="size-3.5 text-gold-soft" /> متجرك الموثوق في كربلاء
      </div>
      <div className="glass-dark animate-float-delay absolute -bottom-2 -left-5 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <MapPin className="size-3.5 text-gold-soft" /> كربلاء - شارع النقيب
      </div>
    </div>
  );
}

function PhoneVisual() {
  return (
    <div className="relative flex items-center justify-center">
      <div className="absolute size-56 rounded-full bg-brand/40 blur-3xl sm:size-72" />
      <div className="animate-float-slow relative z-10 -rotate-6 rounded-[2.4rem] border-[5px] border-[#141416] bg-[#141416] p-1.5 shadow-[0_40px_60px_-20px_rgba(0,0,0,0.6)]">
        <div className="relative flex h-60 w-32 items-center justify-center overflow-hidden rounded-[1.8rem] bg-gradient-to-b from-[#3a0d0d] via-brand to-brand-deep sm:h-72 sm:w-36">
          <span className="absolute top-2 left-1/2 h-4 w-12 -translate-x-1/2 rounded-full bg-black/70" />
          <Smartphone className="relative size-12 text-gold-soft" strokeWidth={1.3} />
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[8px] font-bold tracking-widest text-white/70">
            TEL BAGHDAD
          </span>
        </div>
      </div>
      <div className="glass-dark animate-float absolute -top-3 right-2 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <BadgeCheck className="size-3.5 text-gold-soft" /> أصلي 100%
      </div>
      <div className="glass-dark animate-float-delay absolute -bottom-3 -left-2 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <Sparkles className="size-3.5 text-gold-soft" /> أحدث إصدار
      </div>
    </div>
  );
}

function LaptopVisual() {
  return (
    <div className="relative flex items-center justify-center">
      <div className="absolute size-56 rounded-full bg-brand/35 blur-3xl sm:size-72" />
      <div className="animate-float-slow relative z-10">
        <div className="overflow-hidden rounded-t-xl border border-white/10 bg-gradient-to-b from-[#2a2a2e] to-[#151518] shadow-[0_40px_60px_-20px_rgba(0,0,0,0.6)]">
          <div className="relative flex h-40 w-64 items-center justify-center bg-gradient-to-br from-brand-deep via-brand to-[#5c1111] sm:h-48 sm:w-80">
            <Laptop className="size-14 text-white/90" strokeWidth={1.3} />
            <span className="absolute top-2 left-1/2 -translate-x-1/2 whitespace-nowrap text-[8px] font-bold tracking-widest text-white/60">
              POWER TO WORK
            </span>
          </div>
        </div>
        <div className="mx-auto h-3 w-[88%] rounded-b-2xl bg-gradient-to-b from-[#2a2a2e] to-[#0e0e10]" />
      </div>
      <div className="glass-dark animate-float absolute -top-4 -right-3 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <Zap className="size-3.5 text-gold-soft" /> أداء فائق
      </div>
    </div>
  );
}

function CardVisual() {
  return (
    <div className="relative flex items-center justify-center">
      <div className="absolute size-56 rounded-full bg-gold/20 blur-3xl sm:size-72" />
      <div className="animate-float-slow relative z-10 w-64 -rotate-3 rounded-3xl bg-gold-grad p-5 shadow-[0_40px_60px_-20px_rgba(0,0,0,0.55)] sm:w-72">
        <div className="flex items-center justify-between">
          <span className="rounded-md bg-[#8a6d1a] px-2.5 py-1 text-[9px] font-black tracking-widest text-white">
            TEL BAGHDAD
          </span>
          <CreditCard className="size-6 text-white/90" />
        </div>
        <span className="mt-6 block h-8 w-10 rounded-md bg-gradient-to-br from-gold-soft to-[#9a7b1e] ring-1 ring-white/40" />
        <p
          dir="ltr"
          className="font-display mt-5 text-center text-lg font-bold tracking-[0.18em] text-white/95"
        >
          •••• •••• •••• 7779
        </p>
        <div className="mt-4 flex items-center justify-between text-[10px] font-semibold text-white/85">
          <span>قسّط براحة</span>
          <span dir="ltr">IQD</span>
        </div>
      </div>
      <div className="glass-dark animate-float absolute -top-3 -right-3 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <Banknote className="size-3.5 text-gold-soft" /> أقساط مرنة
      </div>
    </div>
  );
}

function ShieldVisual() {
  return (
    <div className="relative flex items-center justify-center">
      <div className="absolute size-56 rounded-full bg-brand/35 blur-3xl sm:size-72" />
      <div className="relative z-10 flex size-40 items-center justify-center rounded-full border border-white/15 bg-gradient-to-b from-white/15 to-white/5 sm:size-48">
        <div className="bg-brand-gold-grad flex size-32 items-center justify-center rounded-full sm:size-40">
          <ShieldCheck className="size-16 text-white sm:size-20" strokeWidth={1.6} />
        </div>
      </div>
      <span className="animate-pulse-ring absolute size-40 rounded-full border-2 border-gold/50 sm:size-48" />
      <div className="glass-dark animate-float absolute -top-4 right-8 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <BadgeCheck className="size-3.5 text-gold-soft" /> ضمان الوكيل الرسمي
      </div>
      <div className="glass-dark animate-float-delay absolute -bottom-2 -left-6 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <Headphones className="size-3.5 text-gold-soft" /> دعم فني
      </div>
    </div>
  );
}

function TruckVisual() {
  return (
    <div className="relative flex items-center justify-center">
      <div className="absolute size-56 rounded-full bg-brand/35 blur-3xl sm:size-72" />
      <svg
        viewBox="0 0 200 80"
        fill="none"
        aria-hidden="true"
        className="absolute h-24 w-56 text-white/25 sm:w-72"
      >
        <path
          d="M8 60 C 60 20 130 20 190 45"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="7 8"
          strokeLinecap="round"
        />
        <circle cx="8" cy="60" r="5" fill="currentColor" />
        <circle cx="190" cy="45" r="5" fill="currentColor" />
      </svg>
      <div className="animate-float-slow relative z-10 flex size-36 items-center justify-center rounded-[2rem] bg-gradient-to-b from-[#2a2a2e] to-[#151518] shadow-[0_40px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/15 sm:size-44">
        <Truck className="size-16 text-gold-soft sm:size-20" strokeWidth={1.4} />
      </div>
      <div className="glass-dark animate-float absolute -top-3 -right-6 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <MapPin className="size-3.5 text-gold-soft" /> لجميع المحافظات
      </div>
      <div className="glass-dark animate-float-delay absolute -bottom-2 -left-4 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white">
        <Zap className="size-3.5 text-gold-soft" /> خلال 24 ساعة
      </div>
    </div>
  );
}

const VISUALS: Record<VisualKey, () => ReactElement> = {
  brand: BrandVisual,
  phones: PhoneVisual,
  laptops: LaptopVisual,
  installments: CardVisual,
  warranty: ShieldVisual,
  delivery: TruckVisual,
};

/* ------------------------------------------------------------------ */
/*  Main slider                                                        */
/* ------------------------------------------------------------------ */

export default function HeroBanner() {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const touchX = useRef<number | null>(null);

  const paginate = useCallback((d: number) => {
    setDirection(d);
    setIndex((i) => (i + d + SLIDES.length) % SLIDES.length);
  }, []);

  /* Keep a ref of the current index so goTo can compute direction. */
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  const goTo = useCallback((i: number) => {
    setDirection(i > indexRef.current ? 1 : -1);
    setIndex(i);
  }, []);

  /* Hash CTAs (#products, #laptops, #contact …) scroll the page to their
     section. We drive the scroll ourselves — the same proven pattern the
     navbar uses — because a native anchor jump can land imprecisely on
     sections wrapped in content-visibility (`cv-section`), where the
     browser may measure the estimated height instead of the real one. */
  const scrollToCta = useCallback((e: MouseEvent<HTMLAnchorElement>) => {
    const href = e.currentTarget.getAttribute("href");
    if (!href || !href.startsWith("#")) return;
    e.preventDefault();
    const el = document.querySelector(href);
    if (!el) return;
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }, []);

  /* Auto-play every 5 seconds from the moment the page loads — on every
     device. Hover-pause was removed on purpose: on touch devices the
     first tap fires a synthesized mouseenter that used to freeze the
     slider (no reliable mouseleave follows), so the hero never rotated
     on its own for mobile visitors. The timer simply keeps running;
     manual swipe and dot clicks still work and restart a full countdown. */
  useEffect(() => {
    const timer = setInterval(() => paginate(1), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [paginate, index]);

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 48) return;
    if (dx < 0) paginate(1);
    else paginate(-1);
  };

  const slide = SLIDES[index];
  const Visual = VISUALS[slide.visual];

  return (
    <section id="home" className="relative overflow-hidden bg-white pt-24 sm:pt-28">
      {/* ---- Full-width hero slider ---- */}
      <div
        className="relative h-[540px] overflow-hidden select-none sm:h-[600px] lg:h-[640px]"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="region"
        aria-roledescription="carousel"
        aria-label="عروض تل بغداد"
      >
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={slide.id}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.55, ease: EASE }}
            className="absolute inset-0"
            style={{ background: slide.gradient }}
          >
            {/* Decorative layers */}
            <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/5" />
            <div className="pointer-events-none absolute -top-20 -left-20 size-72 rounded-full border-[20px] border-white/8" />
            <div className="pointer-events-none absolute -right-16 -bottom-24 size-80 rounded-full border-[24px] border-white/6" />
            <div className="pointer-events-none absolute top-1/4 right-1/4 size-64 rounded-full bg-gold/15 blur-[110px]" />
            <div className="pointer-events-none absolute bottom-0 left-1/3 size-72 rounded-full bg-brand/30 blur-[120px]" />
            <div className="bg-brand-gold-grad absolute inset-x-0 top-0 h-1 opacity-80" />

            {/* Content — fluid across every breakpoint:
                · phones (<640): compact vertical stack — smaller type, tight
                  gaps, scaled-down visual, all fully inside the viewport.
                · tablets (640–1023): compact column at sm, then a proper row
                  layout at md (like desktop) so nothing ever clips. The
                  feature chips are visible from sm: up exactly as approved.
                · desktop (lg+): the exact approved layout. */}
            <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center gap-4 px-5 sm:gap-5 sm:px-10 md:flex-row md:items-center md:justify-between md:gap-8 lg:gap-8 lg:px-16">
              <div className="max-w-xl text-center md:max-w-md md:text-start lg:max-w-xl">
                <motion.span
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.1, ease: EASE }}
                  className="glass-dark inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold text-gold-soft sm:px-4 sm:py-1.5 sm:text-sm"
                >
                  <Sparkles className="size-4" />
                  {slide.eyebrow}
                </motion.span>

                <motion.h1
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
                  className="font-display mt-3 text-3xl font-black leading-[1.15] tracking-tight text-white drop-shadow-lg sm:mt-5 sm:text-4xl md:text-5xl lg:text-6xl"
                >
                  {slide.title}{" "}
                  <span className="text-gold-brand-grad">{slide.highlight}</span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.3, ease: EASE }}
                  className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-white/80 sm:mt-4 sm:text-sm md:mx-0 md:text-base"
                >
                  {slide.subtitle}
                </motion.p>

                {/* Stacked feature chips — rendered from sm: up (tablet and
                    desktop) as approved; only phones (<640px) hide them so
                    the compact column stays fully inside the viewport, with
                    the trust strip right below carrying the same promises. */}
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.36, ease: EASE }}
                  className="mt-4 hidden flex-wrap justify-center gap-2 sm:flex md:justify-start lg:mt-5 lg:justify-start"
                >
                  {HERO_FEATURES.map((f) => (
                    <span
                      key={f.label}
                      className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold text-gold-soft sm:text-xs"
                    >
                      <f.icon className="size-3.5" />
                      {f.label}
                    </span>
                  ))}
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.45, ease: EASE }}
                  className="mt-5 flex justify-center sm:mt-6 md:justify-start"
                >
                  {slide.ctaHref.startsWith("/") ? (
                    <Link
                      to={slide.ctaHref}
                      className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-brand-deep shadow-lift transition-all duration-300 hover:-translate-y-0.5 hover:shadow-brand-gold active:scale-95 sm:px-7 sm:py-3.5 sm:text-sm"
                    >
                      {slide.ctaText}
                      <ArrowLeft className="size-4" />
                    </Link>
                  ) : (
                    <a
                      href={slide.ctaHref}
                      onClick={scrollToCta}
                      className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-brand-deep shadow-lift transition-all duration-300 hover:-translate-y-0.5 hover:shadow-brand-gold active:scale-95 sm:px-7 sm:py-3.5 sm:text-sm"
                    >
                      {slide.ctaText}
                      <ArrowLeft className="size-4" />
                    </a>
                  )}
                </motion.div>
              </div>

              {/* Device visual — scaled on phones/tablets so every slide
                  fits fully inside the viewport, natural size on lg+. */}
              <motion.div
                initial={{ opacity: 0, y: 30, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.7, delay: 0.25, ease: EASE }}
                className="flex h-44 items-start justify-center sm:h-52 md:h-auto md:items-center lg:justify-end"
              >
                <div className="origin-top scale-[0.75] md:origin-center md:scale-[0.9] lg:scale-100">
                  <Visual />
                </div>
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Slim indicator lines — click to jump (autoplay runs every 5s).
            Centered at the bottom of the hero, above the trust strip. */}
        <div className="absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 sm:bottom-12">
          {SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`الانتقال إلى العرض ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                i === index
                  ? "w-8 bg-gold shadow-gold"
                  : "w-4 bg-white/40 hover:bg-white/75",
              )}
            />
          ))}
        </div>
      </div>

      {/* ---- Trust strip overlapping the slider bottom (6 cards) ---- */}
      <div className="relative z-10 mx-auto -mt-10 max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-ink/5 bg-ink/5 shadow-lift sm:grid-cols-3 lg:grid-cols-6">
          {TRUST.map((f) => (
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
      </div>
    </section>
  );
}

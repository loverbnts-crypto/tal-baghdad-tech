import {
  BadgeCheck,
  Cable,
  Gamepad2,
  Headphones,
  Headset,
  Laptop,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Tag,
  Truck,
  Watch,
  Zap,
  type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface StoreProduct {
  id: string;
  name: string;
  category: string;
  /** Product brand (e.g. Apple, Samsung) — shown on premium cards. */
  brand?: string;
  /** Product condition (حالة المنتج): جديد / شبه جديد / مستعمل بحالة ممتازة… */
  condition?: string;
  price: number;
  oldPrice?: number;
  image: string;
  badge?: string;
  rating: number;
  reviews: number;
  description: string;
  specs: string[];
  /** Live inventory info, populated from Convex so the storefront can show
   *  the correct availability status. */
  stockQuantity?: number;
  lowStockThreshold?: number;
}

export interface Testimonial {
  name: string;
  role: string;
  rating: number;
  text: string;
  initial: string;
}

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

export interface RepairService {
  icon: LucideIcon;
  title: string;
  description: string;
  points: string[];
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** Format a number as Iraqi Dinar (western digits, common on IQ storefronts). */
export function formatIQD(amount: number): string {
  return `${amount.toLocaleString("en-US")} د.ع`;
}

/** Monthly installment estimate (12 months, no interest marketing). */
export function monthlyPayment(price: number): number {
  return Math.round(price / 12);
}

/* ------------------------------------------------------------------ */
/*  Contact & social (real company info)                               */
/* ------------------------------------------------------------------ */

export const CONTACT = {
  phoneDisplay: "07736317779",
  phoneIntl: "9647736317779",
  whatsapp: "9647736317779",
  facebook: "https://www.facebook.com/Tel.baghdad.k/",
  instagram: "https://www.instagram.com/tel_baghdad?igsh=MTI1YnpuZTYzenRhZg==",
  address: "كربلاء - شارع النقيب - قرب فلكة التربية",
  hours: "السبت - الخميس: 9:00 صباحاً - 10:00 مساءً",
  mapsEmbed:
    "https://maps.google.com/maps?q=J24G%2B962%20%D9%81%D9%84%D9%83%D8%A9%20%D8%A7%D9%84%D8%AA%D8%B1%D8%A8%D9%8A%D8%A9%20%D9%83%D8%B1%D8%A8%D9%84%D8%A7%D8%A1&t=&z=16&ie=UTF8&iwloc=&output=embed",
  mapsLink: "https://maps.app.goo.gl/459TntRLNT6U8hFs5?g_st=aw",
};

export const waLink = (text: string) =>
  `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;

/* ------------------------------------------------------------------ */
/*  Brands marquee                                                     */
/* ------------------------------------------------------------------ */

export const BRANDS = [
  "Apple",
  "Samsung",
  "Xiaomi",
  "HP",
  "Dell",
  "Lenovo",
  "Sony",
  "JBL",
  "ASUS",
  "OPPO",
  "Realme",
  "Infinix",
  "Canon",
  "Anker",
];

/* ------------------------------------------------------------------ */
/*  Installment / repair / features / testimonials                     */
/* ------------------------------------------------------------------ */

export const INSTALLMENT_STEPS = [
  {
    step: "01",
    title: "اختر منتجك",
    description: "تصفح منتجاتنا الأصلية واختر ما يناسبك من الهواتف واللابتوبات والأجهزة.",
  },
  {
    step: "02",
    title: "قدّم طلب التقسيط",
    description: "أكمل طلب التقسيط في المتجر أو عبر الواتساب خلال دقائق معدودة.",
  },
  {
    step: "03",
    title: "استلم منتجك",
    description: "وافق على الدفعة الشهرية المريحة واستلم منتجك الجديد فوراً.",
  },
];

export const REPAIR_SERVICES: RepairService[] = [
  {
    icon: Smartphone,
    title: "صيانة الهواتف",
    description: "استبدال شاشات وبطاريات وكاميرات لجميع الماركات بقطع أصلية.",
    points: ["شاشات أصلية", "بطاريات مضمونة", "تشخيص مجاني"],
  },
  {
    icon: Laptop,
    title: "صيانة اللابتوبات",
    description: "إصلاح أعطال اللوحة الأم، التبريد، والترقية الفنية الشاملة.",
    points: ["إصلاح قطع إلكترونية", "ترقية RAM و SSD", "تنظيف داخلي احترافي"],
  },
  {
    icon: Zap,
    title: "صيانة الأجهزة الإلكترونية",
    description: "صيانة الأجهزة اللوحية والساعات الذكية والسماعات والأجهزة المنزلية.",
    points: ["قطع غيار أصلية", "ضمان على الصيانة", "أسعار تنافسية"],
  },
];

export const WHY_US: Feature[] = [
  {
    icon: BadgeCheck,
    title: "منتجات أصلية 100٪",
    description: "منتجات 100% أصلية من الوكالات المعتمدة، لا مقلد ولا مجدد.",
  },
  {
    icon: ShieldCheck,
    title: "ضمان رسمي",
    description: "ضمان رسمي سنة على جميع الأجهزة مع دعم فني كامل.",
  },
  {
    icon: Tag,
    title: "أفضل الأسعار",
    description: "أسعار منافسة في السوق العراقي مع عروض حصرية مستمرة.",
  },
  {
    icon: Headset,
    title: "خدمة ما بعد البيع",
    description: "فريق دعم متخصص يرد عليك في أي وقت لحل مشكلاتك التقنية.",
  },
  {
    icon: Truck,
    title: "شحن إلى جميع المحافظات",
    description:
      "التوصيل إلى باقي المحافظات العراقية يستغرق عادةً أكثر من يومين حسب المحافظة وشركة الشحن.",
  },
  {
    icon: Zap,
    title: "توصيل سريع داخل كربلاء",
    description: "توصيل داخل محافظة كربلاء خلال 24 ساعة.",
  },
];

export const TESTIMONIALS: Testimonial[] = [
  {
    name: "أحمد الجبوري",
    role: "عميل - كربلاء",
    rating: 5,
    initial: "أ",
    text: "تعاملت معهم لشراء آيفون، المنتج أصلي 100% مع فاتورة وضمان رسمي. أفضل محل إلكترونيات تعاملت معه في كربلاء.",
  },
  {
    name: "زينب الموسوي",
    role: "عميلة - كربلاء",
    rating: 5,
    initial: "ز",
    text: "اشتريت لابتوب بالتقسيط وكانت التجربة أسهل مما توقعت. فريق محترم وسريع في الرد على الواتساب.",
  },
  {
    name: "مصطفى كريم",
    role: "عميل - بغداد",
    rating: 5,
    initial: "م",
    text: "صلحت عندهم جهاز PS5 وكانت القطعة أصلية والسعر مناسب. شغل نظيف وملتزمين بالوقت المحدد.",
  },
  {
    name: "فاطمة حسن",
    role: "عميلة - كربلاء",
    rating: 4,
    initial: "ف",
    text: "ساعات أبل عندهم أرخص من باقي المحلات مع ضمان سنة. أنصح بأي شخص يريد منتج أصلي وبسعر ممتاز.",
  },
  {
    name: "علي الشمري",
    role: "عميل - الحلة",
    rating: 5,
    initial: "ع",
    text: "طلبت سماعات Sony عبر الواتساب ووصلني التوصيل خلال يومين. خدمة عملاء راقية وأسعار صادقة.",
  },
];

/**
 * Shared Website CMS defaults & types.
 *
 * Imported by BOTH the Convex backend (src/convex/cms.ts) and the React
 * frontend (admin editor + public site), so this file must stay free of any
 * convex-only imports. Keep it plain TypeScript.
 *
 * The admin can edit every section below; the public site falls back to these
 * values until an admin saves a change to Convex.
 */

/** An uploaded image reference — storageId is the Convex file id, url the
 *  resolved display URL (filled server-side on save). */
export interface CmsImageRef {
  storageId?: string;
  url: string;
}

export interface CmsHero {
  badge: string; // small pill above the headline
  title: string; // main headline (first line)
  subtitle: string; // gradient second line
  description: string; // supporting paragraph
  ctaText: string; // primary button label
  ctaLink: string; // primary button target (anchor, path or URL)
  heroImage?: CmsImageRef; // optional image shown on the podium
}

export interface CmsAbout {
  description: string; // company description (footer + about)
  history: string; // company history
  mission: string; // our mission
  vision: string; // our vision
}

export interface CmsContact {
  phones: string[]; // display phone numbers (0XXXXXXXXX)
  whatsapp: string; // international number for wa.me links (964XXXXXXXXX)
  email?: string; // contact email
  address: string; // street address
  hours: string; // working hours text
  mapsLink: string; // google maps link
}

export interface CmsSocial {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  telegram?: string;
}

export interface CmsFooterLink {
  label: string;
  href: string;
}

export interface CmsFooter {
  copyright: string; // bottom bar copyright line
  quickLinks: CmsFooterLink[]; // quick links column
}

export interface CmsSeo {
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  ogImage?: CmsImageRef; // social share image
}

export interface CmsSettings {
  siteName: string;
  tagline: string; // e.g. "للتقنيات الحديثة"
  logo?: CmsImageRef; // navbar/footer logo
  favicon?: CmsImageRef;
  primaryColor: string; // brand primary (red)
  secondaryColor: string; // brand secondary (gold)
}

export type HomeSectionKey =
  | "featured"
  | "newProducts"
  | "bestSellers"
  | "categories"
  | "offers";

export interface HomeSectionConfig {
  key: HomeSectionKey;
  label: string;
  enabled: boolean;
}

export interface CmsHomeSections {
  sections: HomeSectionConfig[]; // display order = array order
}

/** Every editable section key. */
export const CMS_SECTION_KEYS = [
  "hero",
  "about",
  "contact",
  "social",
  "footer",
  "seo",
  "settings",
  "homeSections",
] as const;

export type CmsSectionKey = (typeof CMS_SECTION_KEYS)[number];

export interface CmsContent {
  hero: CmsHero;
  about: CmsAbout;
  contact: CmsContact;
  social: CmsSocial;
  footer: CmsFooter;
  seo: CmsSeo;
  settings: CmsSettings;
  homeSections: CmsHomeSections;
}

/** Default content — mirrors the original static storefront copy. */
export const CMS_DEFAULTS: CmsContent = {
  hero: {
    badge: "وكيل معتمد لأشهر الماركات العالمية",
    title: "تل بغداد",
    subtitle: "للتقنيات الحديثة",
    description:
      "أحدث الهواتف، اللابتوبات، أجهزة الألعاب والإكسسوارات بأفضل الأسعار. منتجات أصلية 100%، ضمان رسمي، وتقسيط مريح بدون تعقيدات.",
    ctaText: "تصفح المنتجات",
    ctaLink: "#products",
  },
  about: {
    description:
      "متجر الإلكترونيات الأول في كربلاء — هواتف، لابتوبات، أجهزة ألعاب وإكسسوارات أصلية 100% مع ضمان رسمي وخدمة ما بعد البيع.",
    history:
      "بدأنا رحلتنا في كربلاء كمتجر متخصص في الأجهزة الذكية، ونمونا لنصبح وجهة موثوقة لعشاق التقنية في العراق، بفضل التزامنا بالمنتجات الأصلية والخدمة الصادقة.",
    mission:
      "توفير أحدث الأجهزة الإلكترونية الأصلية بأسعار منافسة وخدمة ما بعد بيع استثنائية، لنكون الخيار الأول لعملائنا.",
    vision:
      "أن نكون المتجر الرائد في العراق للتقنيات الحديثة، بمعايير عالمية في الجودة والثقة وخدمة العملاء.",
  },
  contact: {
    phones: ["07736317779"],
    whatsapp: "9647736317779",
    email: "",
    address: "كربلاء - شارع النقيب - قرب فلكة التربية",
    hours: "السبت - الخميس: 9:00 صباحاً - 10:00 مساءً",
    mapsLink:
      "https://maps.app.goo.gl/459TntRLNT6U8hFs5?g_st=aw",
  },
  social: {
    facebook: "https://www.facebook.com/Tel.baghdad.k/",
    instagram:
      "https://www.instagram.com/tel_baghdad?igsh=MTI1YnpuZTYzenRhZg==",
  },
  footer: {
    copyright: "تل بغداد للتقنيات الحديثة — جميع الحقوق محفوظة",
    quickLinks: [
      { label: "الرئيسية", href: "#home" },
      { label: "المنتجات", href: "#products" },
      { label: "التقسيط", href: "#installments" },
      { label: "الصيانة", href: "#repair" },
      { label: "آراء العملاء", href: "#reviews" },
      { label: "تواصل معنا", href: "#contact" },
    ],
  },
  seo: {
    metaTitle: "تل بغداد للتقنيات الحديثة | هواتف، لابتوبات وأجهزة ألعاب أصلية",
    metaDescription:
      "متجر تل بغداد في كربلاء — أحدث الهواتف واللابتوبات وأجهزة الألعاب والإكسسوارات الأصلية 100% مع ضمان رسمي وتقسيط مريح وتوصيل لجميع المحافظات.",
    keywords:
      "متجر الكترونيات كربلاء, هواتف اصلية, لابتوبات, اجهزة العاب, بلايستيشن, ايفون, سامسونج, تل بغداد",
  },
  settings: {
    siteName: "تل بغداد",
    tagline: "للتقنيات الحديثة",
    primaryColor: "#c62828",
    secondaryColor: "#d4af37",
  },
  homeSections: {
    sections: [
      { key: "featured", label: "منتجات مميزة", enabled: true },
      { key: "newProducts", label: "أحدث المنتجات", enabled: true },
      { key: "bestSellers", label: "الأكثر مبيعاً", enabled: true },
      { key: "categories", label: "الأقسام", enabled: true },
      { key: "offers", label: "العروض", enabled: true },
    ],
  },
};

/* ------------------------------------------------------------------ */
/*  Policy pages                                                       */
/* ------------------------------------------------------------------ */

export const POLICY_KEYS = [
  "privacy",
  "terms",
  "return",
  "shipping",
] as const;

export type PolicyKey = (typeof POLICY_KEYS)[number];

export const POLICY_META: Record<
  PolicyKey,
  { title: string; defaultContent: string }
> = {
  privacy: {
    title: "سياسة الخصوصية",
    defaultContent: `نلتزم في متجر تل بغداد للتقنيات الحديثة بحماية خصوصية عملائنا واحترام بياناتهم الشخصية.

المعلومات التي نجمعها
نجمع فقط المعلومات اللازمة لمعالجة طلباتك: الاسم، رقم الهاتف، العنوان، وأي تفاصيل إضافية تقدمها عند إتمام الطلب أو التواصل معنا.

كيف نستخدم معلوماتك
تُستخدم بياناتك حصرياً لتنفيذ الطلبات، التوصيل، والتواصل معك بخصوص مشترياتك. لا نبيع ولا نشارك بياناتك مع أي طرف ثالث لأغراض تسويقية.

حماية البيانات
نتخذ إجراءات تقنية وإدارية مناسبة لحماية بياناتك من الوصول غير المصرح به أو الفقدان.

التواصل معنا
لأي استفسار حول سياسة الخصوصية، تواصل معنا عبر صفحة اتصل بنا أو عبر الواتساب.`,
  },
  terms: {
    title: "الشروط والأحكام",
    defaultContent: `باستخدامك موقع متجر تل بغداد للتقنيات الحديثة، فإنك توافق على الشروط والأحكام التالية.

المنتجات والأسعار
جميع المنتجات المعروضة أصلية 100% ومشمولة بضمان رسمي. الأسعار معروضة بالدينار العراقي وقابلة للتغيير دون إشعار مسبق.

الطلبات
يُعد الطلب ملزماً بعد تأكيده من قبل فريقنا عبر الهاتف. نحتفظ بحق إلغاء أي طلب في حال عدم توفر المنتج أو وجود خطأ في السعر.

الملكية الفكرية
جميع المحتويات والعلامات التجارية المعروضة في الموقع مملوكة لأصحابها.

تعديل الشروط
نحتفظ بحق تعديل هذه الشروط في أي وقت، ويعتبر استمرارك في استخدام الموقع موافقة على التعديلات.`,
  },
  return: {
    title: "سياسة الاسترجاع والاستبدال",
    defaultContent: `نسعى في تل بغداد لرضاك الكامل، ولذلك نوفر سياسة استرجاع واضحة ومرنة.

فترة الاسترجاع
يمكنك استرجاع أو استبدال المنتج خلال 7 أيام من تاريخ الاستلام، بشرط أن يكون المنتج بحالته الأصلية مع كامل ملحقاته وعبوته.

حالات الاستبدال
يُستبدل المنتج فوراً في حال وجود عيب مصنعي أو تلف أثناء التوصيل، وذلك خلال فترة الضمان وفق سياسة الوكيل.

استثناءات
لا يشمل الاسترجاع المنتجات التي تم استخدامها أو تركيبها أو فقدان ملحقاتها، وكذلك الملحقات المفتوحة من العبوة.

إجراءات الاسترجاع
تواصل معنا عبر الهاتف أو الواتساب لتسجيل طلب الاسترجاع، وسيقوم فريقنا بتوجيهك للخطوات اللازمة.`,
  },
  shipping: {
    title: "سياسة الشحن والتوصيل",
    defaultContent: `نوفر التوصيل لجميع محافظات العراق عبر شركات شحن موثوقة.

التوصيل داخل كربلاء
يتم التوصيل داخل محافظة كربلاء خلال 24 ساعة من تأكيد الطلب.

التوصيل إلى باقي المحافظات
يستغرق التوصيل إلى باقي المحافظات عادةً من 2 إلى 5 أيام عمل حسب المحافظة وشركة الشحن.

رسوم التوصيل
تُحسب رسوم التوصيل عند إتمام الطلب وتظهر بوضوح قبل التأكيد. قد تتغير الرسوم حسب المحافظة.

تتبع الطلب
فريقنا يتواصل معك هاتفياً لتأكيد الطلب والتنسيق لعملية التسليم في الموعد المناسب لك.`,
  },
};

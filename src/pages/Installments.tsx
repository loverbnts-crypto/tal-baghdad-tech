import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import CartDrawer from "@/components/store/CartDrawer";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import Navbar from "@/components/store/Navbar";
import { FadeUp } from "@/components/store/Section";
import { CartProvider } from "@/lib/cart";
import {
  installmentMonthlyPayment,
  installmentRemaining,
  INSTALLMENT_MONTHS,
  type InstallmentRequest,
} from "@/lib/installments-utils";
import { formatIQD } from "@/lib/orders-utils";
import { StorefrontProvider } from "@/lib/storefront";
import { GOVERNORATES } from "@/lib/orders-utils";
import { WishlistProvider } from "@/lib/wishlist";
import { useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Banknote,
  BriefcaseBusiness,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileCheck2,
  FileText,
  IdCard,
  Landmark,
  Loader2,
  MessageCircle,
  Percent,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Static content                                                     */
/* ------------------------------------------------------------------ */

const HOW_IT_WORKS = [
  {
    icon: CreditCard,
    step: "01",
    title: "اختر جهازك",
    text: "اختر أي منتج من متجرنا — هواتف، لابتوبات، أجهزة ألعاب وأكثر.",
  },
  {
    icon: FileText,
    step: "02",
    title: "قدّم طلب التقسيط",
    text: "أكمل النموذج بالأسفل مع المستندات المطلوبة خلال دقائق.",
  },
  {
    icon: ShieldCheck,
    step: "03",
    title: "نراجع طلبك",
    text: "فريقنا يراجع الطلب ويوافق عليه عادةً خلال 24 ساعة.",
  },
  {
    icon: Wallet,
    step: "04",
    title: "قسّط براحة",
    text: "سدد دفعات شهرية مريحة بدون فوائد واستلم جهازك.",
  },
];

const REQUIREMENTS = [
  "عمر العميل 18 سنة فما فوق",
  "هوية وطنية سارية المفعول",
  "راتب شهري ثابت (موظف حكومي أو قطاع خاص)",
  "عدم وجود التزامات مالية سابقة غير مسددة لدى الشركة",
];

const REQUIRED_DOCS = [
  { icon: IdCard, name: "نسخة من الهوية الوطنية", hint: "وجه وظهر — واضحة ومقروءة" },
  { icon: FileCheck2, name: "بطاقة السكن", hint: "اختياري حسب المحافظة" },
  { icon: FileText, name: "تثبيت الراتب / استمارة", hint: "آخر 3 أشهر إن وجدت" },
  { icon: UploadCloud, name: "أي ملفات إضافية", hint: "مستندات تثبت الدخل أو الوظيفة" },
];

const CONDITIONS = [
  {
    icon: Percent,
    title: "بدون فوائد",
    text: "نقوم بتقسيط الأجهزة بدون أي فوائد أو رسوم إضافية على مدد 6 و12 شهراً.",
  },
  {
    icon: Banknote,
    title: "الدفعة الأولى",
    text: "يمكن أن تبدأ الدفعة الأولى من 10% من سعر الجهاز حسب المنتج.",
  },
  {
    icon: CalendarClock,
    title: "المدد المتاحة",
    text: "اختر بين 6 أو 12 أو 18 أو 24 شهراً حسب سعر الجهاز وقدرتك.",
  },
  {
    icon: ShieldCheck,
    title: "موافقة سريعة",
    text: "نوافق على معظم الطلبات خلال 24 ساعة عمل من تقديم المستندات.",
  },
];

const FAQS = [
  {
    q: "هل التقسيط بدون فوائد حقاً؟",
    a: "نعم، نقوم بتقسيط الأجهزة على مدد 6 و12 شهراً بدون أي فوائد أو رسوم إضافية. أما مدد 18 و24 شهراً فتكون وفق اتفاق خاص مع العميل.",
  },
  {
    q: "ما المدة اللازمة للموافقة على الطلب؟",
    a: "نراجع طلبك والمستندات المرفقة عادةً خلال 24 ساعة عمل، ونتواصل معك هاتفياً أو عبر واتساب لإبلاغك بالقرار.",
  },
  {
    q: "هل يمكنني اختيار أي منتج من المتجر بالتقسيط؟",
    a: "نعم، جميع المنتجات المتوفرة في المتجر مؤهلة للتقسيط — الهواتف واللابتوبات وأجهزة الألعاب والإكسسوارات.",
  },
  {
    q: "ماذا يحدث إذا تأخرت عن قسط شهري؟",
    a: "نتواصل معك أولاً لتذكيرك، ويمكن إعادة جدولة الأقساط باتفاق مسبق. الالتزام بمواعيد السداد يحافظ على تصنيفك الائتماني لدينا.",
  },
  {
    q: "هل أحتاج إلى كفيل؟",
    a: "لا، لا نحتاج إلى كفيل. يكفي تقديم الهوية الوطنية وتثبيت الراتب (أو بطاقة السكن للحالات الخاصة).",
  },
];

const EXAMPLES = [
  { months: 6, price: 2999000, down: 299900 },
  { months: 12, price: 2999000, down: 299900 },
  { months: 12, price: 899000, down: 0 },
  { months: 24, price: 1899000, down: 189900 },
];

/* ------------------------------------------------------------------ */
/*  Form state                                                         */
/* ------------------------------------------------------------------ */

interface InstallmentForm {
  fullName: string;
  phone: string;
  province: string;
  city: string;
  address: string;
  nationalId: string;
  job: string;
  monthlySalary: string;
  employer: string;
  productId: string;
  productName: string;
  productPrice: string;
  downPayment: string;
  months: string;
  notes: string;
}

const EMPTY_FORM: InstallmentForm = {
  fullName: "",
  phone: "",
  province: "",
  city: "",
  address: "",
  nationalId: "",
  job: "",
  monthlySalary: "",
  employer: "",
  productId: "",
  productName: "",
  productPrice: "",
  downPayment: "",
  months: "12",
  notes: "",
};

function normalizePhone(raw: string): string {
  let p = raw.replace(/[^\d]/g, "");
  if (p.startsWith("964")) p = `0${p.slice(3)}`;
  return p;
}

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

/* ------------------------------------------------------------------ */
/*  Small building blocks                                              */
/* ------------------------------------------------------------------ */

function SectionHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-bold text-gold-deep">
        <Sparkles className="size-3.5" />
        {eyebrow}
      </span>
      <h2 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
        {title}
      </h2>
      {text && <p className="mt-3 text-sm leading-relaxed text-ink/55 sm:text-base">{text}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function InstallmentsPage() {
  return (
    <StorefrontProvider>
      <CartProvider>
        <WishlistProvider>
          <InstallmentsContent />
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}

function InstallmentsContent() {
  const data = useQuery(api.products.publicList);
  const submitRequest = useMutation(api.installments.submit);
  const requestUploadTicket = useMutation(api.uploads.requestUploadTicket);
  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl);

  const [form, setForm] = useState<InstallmentForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof InstallmentForm, string>>>({});
  const [files, setFiles] = useState<{ file: File; uploading?: boolean }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<InstallmentRequest | null>(null);
  const [calcPrice, setCalcPrice] = useState("2999000");
  const [calcDown, setCalcDown] = useState("299900");
  const [calcMonths, setCalcMonths] = useState<number>(12);

  const products = data?.products ?? [];

  useEffect(() => {
    document.title = "التقسيط المريح | تل بغداد للتقنيات الحديثة";
  }, []);

  const calc = useMemo(() => {
    const price = Number(calcPrice.replace(/[^\d]/g, "")) || 0;
    const down = Number(calcDown.replace(/[^\d]/g, "")) || 0;
    return {
      price,
      down,
      remaining: installmentRemaining(price, down),
      monthly: installmentMonthlyPayment(price, down, calcMonths),
    };
  }, [calcPrice, calcDown, calcMonths]);

  const set = (key: keyof InstallmentForm, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleProductChange = (productId: string) => {
    if (!productId) {
      set("productId", "");
      return;
    }
    const p = products.find((x) => x._id === productId);
    if (!p) return;
    setForm((f) => ({
      ...f,
      productId,
      productName: p.nameAr,
      productPrice: String(p.price),
      downPayment: String(Math.round(p.price * 0.1)),
    }));
    setErrors((e) => ({ ...e, productName: undefined, productPrice: undefined }));
  };

  const handleFiles = (list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list).slice(0, 6 - files.length);
    if (next.length === 0) return;
    setFiles((f) => [...f, ...next.map((file) => ({ file }))]);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof InstallmentForm, string>> = {};
    if (form.fullName.trim().length < 3) next.fullName = "يرجى إدخال الاسم الكامل";
    if (!/^0\d{9,10}$/.test(normalizePhone(form.phone))) next.phone = "رقم غير صحيح — مثال: 07701234567";
    if (!form.province) next.province = "يرجى اختيار المحافظة";
    if (!form.city.trim()) next.city = "يرجى إدخال المدينة أو القضاء";
    if (!form.address.trim()) next.address = "يرجى إدخال العنوان";
    if (!/^\d{6,16}$/.test(form.nationalId.trim())) next.nationalId = "رقم الهوية غير صحيح";
    if (!form.job.trim()) next.job = "يرجى إدخال الوظيفة";
    if (!form.employer.trim()) next.employer = "يرجى إدخال جهة العمل";
    if (!(Number(form.monthlySalary) > 0)) next.monthlySalary = "يرجى إدخال الراتب الشهري";
    if (!form.productName.trim()) next.productName = "يرجى اختيار المنتج أو كتابة اسمه";
    const price = Number(form.productPrice.replace(/[^\d]/g, ""));
    if (!(price > 0)) next.productPrice = "يرجى إدخال سعر المنتج";
    if (!(Number(form.downPayment) >= 0) || Number(form.downPayment) > price) {
      next.downPayment = "الدفعة الأولى يجب أن تكون بين 0 وسعر المنتج";
    }
    if (!INSTALLMENT_MONTHS.includes(Number(form.months) as (typeof INSTALLMENT_MONTHS)[number])) {
      next.months = "اختر مدة تقسيط صحيحة";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const uploadFiles = async (): Promise<{ storageId: string; name: string }[]> => {
    const uploaded: { storageId: string; name: string }[] = [];
    for (const entry of files) {
      try {
        const ticket = await requestUploadTicket({ kind: "installment" });
        const postUrl = await generateUploadUrl({ token: ticket.token });
        const res = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": entry.file.type || "application/octet-stream" },
          body: entry.file,
        });
        if (!res.ok) throw new Error("فشل رفع الملف");
        const json = (await res.json()) as { storageId: string };
        uploaded.push({ storageId: json.storageId, name: entry.file.name });
      } catch {
        throw new Error(`تعذر رفع الملف "${entry.file.name}"`);
      }
    }
    return uploaded;
  };

  const handleSubmit = async () => {
    if (!validate()) {
      toast.error("يرجى استكمال البيانات المطلوبة", {
        description: "تحقق من الحقول المحددة بالأحمر",
      });
      return;
    }
    setSubmitting(true);
    try {
      const documentFiles = await uploadFiles();
      const request = await submitRequest({
        customer: {
          fullName: form.fullName.trim(),
          phone: normalizePhone(form.phone),
          province: form.province,
          city: form.city.trim(),
          address: form.address.trim(),
        },
        financial: {
          nationalId: form.nationalId.trim(),
          job: form.job.trim(),
          monthlySalary: Number(form.monthlySalary),
          employer: form.employer.trim(),
        },
        installment: {
          productId: form.productId ? (form.productId as Doc<"products">["_id"]) : undefined,
          productName: form.productName.trim(),
          productPrice: Number(form.productPrice.replace(/[^\d]/g, "")),
          downPayment: Number(form.downPayment) || 0,
          months: Number(form.months),
        },
        notes: form.notes.trim() || undefined,
        documentFiles,
      });
      if (!request) throw new Error("تعذر إرسال الطلب");
      setDone(request);
      window.scrollTo({ top: 0, behavior: "smooth" });
      toast.success("تم إرسال طلب التقسيط بنجاح 🎉");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSubmitting(false);
    }
  };

  /* -------- success screen -------- */
  if (done) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen bg-white text-ink"
      >
        <Navbar />
        <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col items-center justify-center gap-6 px-4 py-24 text-center">
          <span className="flex size-24 items-center justify-center rounded-full bg-emerald-600/10 ring-8 ring-emerald-600/5">
            <CheckCircle2 className="size-12 text-emerald-600" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-extrabold text-ink">
              تم استلام طلبك بنجاح 🎉
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink/55">
              سيتواصل معك فريق تل بغداد هاتفياً خلال 24 ساعة عمل لتأكيد بياناتك
              وإتمام إجراءات الموافقة.
            </p>
          </div>
          <div className="w-full rounded-3xl border border-ink/5 bg-mist p-6 shadow-soft">
            <p className="text-xs text-ink/45">رقم طلب التقسيط</p>
            <p className="font-display mt-1 text-2xl font-black tracking-wide text-brand">
              {done.requestNumber}
            </p>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-ink/55">المنتج</span>
              <span className="font-bold text-ink">{done.installment.productName}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink/55">القسط الشهري</span>
              <span className="font-display font-black text-gold-deep">
                {formatIQD(done.installment.monthlyPayment)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink/55">المدة</span>
              <span className="font-bold text-ink">{done.installment.months} شهر</span>
            </div>
          </div>
          <a
            href={`tel:07736317779`}
            className="btn-shine flex items-center gap-2 rounded-full bg-brand px-7 py-3 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-95"
          >
            <Phone className="size-4" />
            للاستفسار: 07736317779
          </a>
        </main>
        <Footer />
        <CartDrawer />
        <FloatingWhatsApp />
      </motion.div>
    );
  }

  const price = Number(form.productPrice.replace(/[^\d]/g, "")) || 0;
  const down = Number(form.downPayment) || 0;
  const months = Number(form.months) || 12;
  const formMonthly = installmentMonthlyPayment(price, down, months);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="min-h-screen overflow-x-clip bg-white text-ink"
    >
      <Navbar />

      <main>
        {/* ================= HERO ================= */}
        <section className="relative overflow-hidden bg-ink pt-32 pb-24 text-white sm:pt-36 sm:pb-28">
          <div className="pointer-events-none absolute inset-0">
            <div className="bg-brand-gold-grad absolute inset-x-0 top-0 h-1" />
            <div className="absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-brand/25 blur-[130px]" />
            <div className="absolute bottom-0 left-1/5 h-72 w-72 rounded-full bg-gold/15 blur-[110px]" />
            <div className="bg-dot-grid absolute inset-0 opacity-[0.05]" />
          </div>
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
            <div>
              <FadeUp>
                <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-medium text-gold-soft">
                  <CreditCard className="size-4" />
                  خدمة التقسيط المريح
                </span>
              </FadeUp>
              <FadeUp delay={0.08}>
                <h1 className="font-display mt-5 text-4xl font-extrabold leading-tight sm:text-5xl">
                  اشترِ الآن و<span className="text-gold-brand-grad">قسّط براحة</span>
                </h1>
              </FadeUp>
              <FadeUp delay={0.16}>
                <p className="mt-5 max-w-lg text-base leading-relaxed text-white/60 sm:text-lg">
                  أحدث الهواتف واللابتوبات وأجهزة الألعاب بالتقسيط بدون فوائد،
                  بموافقة سريعة خلال 24 ساعة واستلام فوري للمنتج من فرعنا في كربلاء.
                </p>
              </FadeUp>
              <FadeUp delay={0.24}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <a
                    href="#request"
                    className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-brand px-8 py-4 text-base font-bold text-white shadow-brand transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.97]"
                  >
                    قدّم طلبك الآن
                  </a>
                  <a
                    href="#calculator"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-8 py-4 text-base font-bold text-white backdrop-blur transition-all duration-300 hover:border-gold/50 hover:bg-white/10 active:scale-[0.97]"
                  >
                    <Calculator className="size-5 text-gold-soft" />
                    احسب قسطك
                  </a>
                </div>
              </FadeUp>
              <FadeUp delay={0.32}>
                <div className="mt-10 grid max-w-md grid-cols-3 gap-4">
                  {[
                    ["0%", "فوائد"],
                    ["24 س", "موافقة سريعة"],
                    ["6-24", "شهراً للتقسيط"],
                  ].map(([v, l]) => (
                    <div key={l} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
                      <p className="font-display text-xl font-black text-gold-soft">{v}</p>
                      <p className="mt-1 text-[11px] text-white/55">{l}</p>
                    </div>
                  ))}
                </div>
              </FadeUp>
            </div>

            {/* Calculator card (hero) */}
            <FadeUp delay={0.15} className="w-full">
              <div id="calculator" className="glass-dark scroll-mt-28 rounded-[1.75rem] p-7 shadow-lift ring-1 ring-gold/30">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-gold-grad text-ink shadow-gold">
                    <Calculator className="size-5" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-extrabold text-white">حاسبة التقسيط</p>
                    <p className="text-xs text-white/50">بدون فوائد — قسّط على مريحك</p>
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">سعر المنتج (د.ع)</Label>
                    <Input
                      dir="ltr"
                      inputMode="numeric"
                      value={calcPrice}
                      onChange={(e) => setCalcPrice(e.target.value)}
                      className="h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm font-bold text-white placeholder:text-white/30 focus:border-gold/50"
                    />
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">الدفعة الأولى (د.ع)</Label>
                    <Input
                      dir="ltr"
                      inputMode="numeric"
                      value={calcDown}
                      onChange={(e) => setCalcDown(e.target.value)}
                      className="h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm font-bold text-white placeholder:text-white/30 focus:border-gold/50"
                    />
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">مدة التقسيط</Label>
                    <div className="grid grid-cols-4 gap-2">
                      {INSTALLMENT_MONTHS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCalcMonths(m)}
                          className={`rounded-xl py-2.5 text-sm font-bold transition-all ${
                            calcMonths === m
                              ? "bg-gold-grad text-ink shadow-gold"
                              : "border border-white/15 bg-white/5 text-white/70 hover:border-gold/40"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 rounded-2xl bg-white/8 p-5 ring-1 ring-white/10">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/55">المبلغ المتبقي</span>
                    <span className="font-bold text-white">{formatIQD(calc.remaining)}</span>
                  </div>
                  <div className="mt-3 flex items-end justify-between border-t border-white/10 pt-3">
                    <span className="text-sm text-white/55">القسط الشهري</span>
                    <span className="font-display text-2xl font-black text-gold-soft">
                      {formatIQD(calc.monthly)}
                      <span className="ml-1 text-xs font-medium text-white/45">/ شهرياً</span>
                    </span>
                  </div>
                </div>

                <a
                  href="#request"
                  className="btn-shine mt-5 flex items-center justify-center gap-2 rounded-full bg-brand py-3.5 text-sm font-bold text-white shadow-brand transition-all hover:bg-brand-deep active:scale-[0.98]"
                >
                  <Send className="size-4" />
                  قدّم طلبك الآن
                </a>
              </div>
            </FadeUp>
          </div>
        </section>

        {/* ================= HOW IT WORKS ================= */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeUp>
              <SectionHeading
                eyebrow="كيف يعمل"
                title="أربع خطوات بسيطة"
                text="من اختيار الجهاز حتى الاستلام والتقسيط — كل شيء واضح وبدون تعقيد."
              />
            </FadeUp>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS.map((s, i) => (
                <FadeUp key={s.title} delay={i * 0.08}>
                  <div className="group h-full rounded-3xl border border-ink/5 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-gold">
                    <div className="flex items-center justify-between">
                      <span className="flex size-12 items-center justify-center rounded-2xl bg-brand/10 text-brand-deep transition-all duration-300 group-hover:bg-brand-grad group-hover:text-white">
                        <s.icon className="size-5" />
                      </span>
                      <span className="font-display text-4xl font-black text-ink/6 transition-colors group-hover:text-gold/25">
                        {s.step}
                      </span>
                    </div>
                    <h3 className="font-display mt-5 text-lg font-extrabold text-ink">{s.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink/55">{s.text}</p>
                  </div>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        {/* ================= REQUIREMENTS + DOCS ================= */}
        <section className="bg-mist py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Requirements */}
              <FadeUp>
                <div className="h-full rounded-3xl border border-ink/5 bg-white p-7 shadow-soft sm:p-8">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-brand/10 text-brand-deep">
                      <ShieldCheck className="size-5" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold tracking-wide text-gold-deep">الشروط الأساسية</p>
                      <h3 className="font-display text-xl font-extrabold text-ink">متطلبات التقسيط</h3>
                    </div>
                  </div>
                  <ul className="mt-6 space-y-4">
                    {REQUIREMENTS.map((r) => (
                      <li key={r} className="flex items-start gap-3 text-sm text-ink/70">
                        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600/10">
                          <CheckCircle2 className="size-4 text-emerald-600" />
                        </span>
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              </FadeUp>

              {/* Documents */}
              <FadeUp delay={0.1}>
                <div className="h-full rounded-3xl border border-ink/5 bg-white p-7 shadow-soft sm:p-8">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-gold/15 text-gold-deep">
                      <FileText className="size-5" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold tracking-wide text-gold-deep">المستندات المطلوبة</p>
                      <h3 className="font-display text-xl font-extrabold text-ink">المستندات المرفقة</h3>
                    </div>
                  </div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {REQUIRED_DOCS.map((d) => (
                      <div
                        key={d.name}
                        className="rounded-2xl border border-ink/5 bg-mist p-4 transition-all hover:border-gold/40"
                      >
                        <d.icon className="size-5 text-brand-deep" />
                        <p className="mt-2.5 text-sm font-bold text-ink">{d.name}</p>
                        <p className="mt-0.5 text-[11px] text-ink/45">{d.hint}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </FadeUp>
            </div>
          </div>
        </section>

        {/* ================= CONDITIONS + EXAMPLES ================= */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeUp>
              <SectionHeading
                eyebrow="شروط التقسيط"
                title="شروط واضحة وبدون مفاجآت"
              />
            </FadeUp>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {CONDITIONS.map((c, i) => (
                <FadeUp key={c.title} delay={i * 0.08}>
                  <div className="h-full rounded-3xl border border-ink/5 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-gold">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-gold-grad text-white shadow-brand-gold">
                      <c.icon className="size-5" />
                    </span>
                    <h3 className="font-display mt-5 text-base font-extrabold text-ink">{c.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink/55">{c.text}</p>
                  </div>
                </FadeUp>
              ))}
            </div>

            {/* Monthly examples */}
            <FadeUp>
              <div className="mt-14">
                <h3 className="font-display text-center text-2xl font-extrabold text-ink">
                  أمثلة على الأقساط الشهرية
                </h3>
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {EXAMPLES.map((ex) => {
                    const monthly = installmentMonthlyPayment(ex.price, ex.down, ex.months);
                    return (
                      <div
                        key={`${ex.price}-${ex.months}`}
                        className="rounded-3xl border border-ink/5 bg-mist p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:bg-white hover:shadow-gold"
                      >
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-[11px] font-bold text-brand-deep">
                          <CalendarClock className="size-3" />
                          {ex.months} شهراً
                        </span>
                        <p className="mt-4 text-xs text-ink/45">سعر الجهاز</p>
                        <p className="font-display text-lg font-extrabold text-ink">{formatIQD(ex.price)}</p>
                        <p className="mt-2 text-xs text-ink/45">
                          دفعة أولى {ex.down > 0 ? formatIQD(ex.down) : "بدون"}
                        </p>
                        <p className="font-display mt-3 border-t border-dashed border-ink/10 pt-3 text-2xl font-black text-brand">
                          {formatIQD(monthly)}
                        </p>
                        <p className="mt-1 text-[11px] text-ink/45">شهرياً</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </FadeUp>
          </div>
        </section>

        {/* ================= REQUEST FORM ================= */}
        <section id="request" className="scroll-mt-24 bg-ink py-20 text-white sm:py-24">
          <div className="pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <FadeUp>
              <div className="text-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-bold text-gold-soft">
                  <Send className="size-3.5" />
                  نموذج طلب التقسيط
                </span>
                <h2 className="font-display mt-4 text-3xl font-extrabold sm:text-4xl">
                  قدّم طلبك الآن <span className="text-gold-brand-grad">واحصل على الموافقة</span>
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/55">
                  املأ البيانات أدناه وأرفق المستندات المطلوبة — سيتواصل معك فريقنا خلال 24 ساعة عمل.
                </p>
              </div>
            </FadeUp>

            <FadeUp delay={0.1}>
              <div className="glass-dark mt-10 rounded-[1.75rem] p-6 ring-1 ring-gold/25 sm:p-8">
                <div className="grid gap-5 sm:grid-cols-2">
                  {/* Personal */}
                  <div className="sm:col-span-2">
                    <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-white">
                      <User className="size-4 text-gold-soft" />
                      البيانات الشخصية
                    </p>
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">الاسم الكامل *</Label>
                    <Input
                      value={form.fullName}
                      onChange={(e) => set("fullName", e.target.value)}
                      placeholder="مثال: أحمد محمد الجبوري"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.fullName ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.fullName && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.fullName}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">رقم الهاتف *</Label>
                    <Input
                      dir="ltr"
                      inputMode="tel"
                      value={form.phone}
                      onChange={(e) => set("phone", e.target.value)}
                      placeholder="07701234567"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.phone ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.phone && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.phone}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">المحافظة *</Label>
                    <select
                      value={form.province}
                      onChange={(e) => set("province", e.target.value)}
                      className={`h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50 ${errors.province ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    >
                      <option value="" className="bg-ink text-white">اختر المحافظة…</option>
                      {GOVERNORATES.map((g) => (
                        <option key={g} value={g} className="bg-ink text-white">{g}</option>
                      ))}
                    </select>
                    {errors.province && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.province}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">المدينة / القضاء *</Label>
                    <Input
                      value={form.city}
                      onChange={(e) => set("city", e.target.value)}
                      placeholder="مثال: مركز مدينة كربلاء"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.city ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.city && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.city}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">العنوان الكامل *</Label>
                    <Textarea
                      rows={2}
                      value={form.address}
                      onChange={(e) => set("address", e.target.value)}
                      placeholder="الحي، الشارع، رقم الدار…"
                      className={`rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.address ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.address && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.address}</p>}
                  </div>

                  {/* Financial */}
                  <div className="sm:col-span-2 mt-2">
                    <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-white">
                      <BriefcaseBusiness className="size-4 text-gold-soft" />
                      البيانات الوظيفية والمالية
                    </p>
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">رقم الهوية الوطنية *</Label>
                    <Input
                      dir="ltr"
                      inputMode="numeric"
                      value={form.nationalId}
                      onChange={(e) => set("nationalId", e.target.value)}
                      placeholder="أرقام فقط"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.nationalId ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.nationalId && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.nationalId}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">الوظيفة *</Label>
                    <Input
                      value={form.job}
                      onChange={(e) => set("job", e.target.value)}
                      placeholder="مثال: موظف حكومي / مهندس"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.job ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.job && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.job}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">الراتب الشهري (د.ع) *</Label>
                    <Input
                      dir="ltr"
                      inputMode="numeric"
                      value={form.monthlySalary}
                      onChange={(e) => set("monthlySalary", e.target.value)}
                      placeholder="500000"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.monthlySalary ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.monthlySalary && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.monthlySalary}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">جهة العمل *</Label>
                    <Input
                      value={form.employer}
                      onChange={(e) => set("employer", e.target.value)}
                      placeholder="اسم الدائرة أو الشركة"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.employer ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.employer && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.employer}</p>}
                  </div>

                  {/* Installment */}
                  <div className="sm:col-span-2 mt-2">
                    <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-white">
                      <CreditCard className="size-4 text-gold-soft" />
                      تفاصيل التقسيط
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">المنتج المطلوب *</Label>
                    <select
                      value={form.productId}
                      onChange={(e) => handleProductChange(e.target.value)}
                      className="h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50"
                    >
                      <option value="" className="bg-ink text-white">اختر من متجرنا…</option>
                      {products.map((p) => (
                        <option key={p._id} value={p._id} className="bg-ink text-white">
                          {p.nameAr} — {formatIQD(p.price)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">أو اكتب اسم المنتج يدوياً *</Label>
                    <Input
                      value={form.productName}
                      onChange={(e) => set("productName", e.target.value)}
                      placeholder="مثال: آيفون 15 برو ماكس 256GB"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.productName ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.productName && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.productName}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">سعر المنتج (د.ع) *</Label>
                    <Input
                      dir="ltr"
                      inputMode="numeric"
                      value={form.productPrice}
                      onChange={(e) => set("productPrice", e.target.value)}
                      placeholder="2999000"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.productPrice ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.productPrice && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.productPrice}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">الدفعة الأولى (د.ع)</Label>
                    <Input
                      dir="ltr"
                      inputMode="numeric"
                      value={form.downPayment}
                      onChange={(e) => set("downPayment", e.target.value)}
                      placeholder="0"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.downPayment ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.downPayment && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.downPayment}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">مدة التقسيط *</Label>
                    <select
                      value={form.months}
                      onChange={(e) => set("months", e.target.value)}
                      className={`h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50 ${errors.months ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    >
                      {INSTALLMENT_MONTHS.map((m) => (
                        <option key={m} value={m} className="bg-ink text-white">{m} شهراً</option>
                      ))}
                    </select>
                    {errors.months && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.months}</p>}
                  </div>

                  {/* Live monthly payment preview */}
                  {price > 0 && (
                    <div className="sm:col-span-2 rounded-2xl border border-gold/30 bg-gold/10 px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-sm text-white/70">
                          قسطك الشهري التقريبي ({months} شهراً)
                        </span>
                        <span className="font-display text-2xl font-black text-gold-soft">
                          {formatIQD(formMonthly)}
                          <span className="ml-1 text-xs text-white/50">/ شهرياً</span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Notes + files */}
                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">ملاحظات <span className="font-normal text-white/35">(اختياري)</span></Label>
                    <Textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => set("notes", e.target.value)}
                      placeholder="أي تفاصيل إضافية تساعدنا في مراجعة طلبك"
                      className="rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50"
                    />
                  </div>

                  {/* File upload */}
                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">
                      المستندات المرفقة <span className="font-normal text-white/35">(هوية، بطاقة سكن، تثبيت راتب…)</span>
                    </Label>
                    <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/20 bg-white/5 px-6 py-8 text-center transition-all hover:border-gold/50 hover:bg-white/8">
                      <UploadCloud className="size-8 text-gold-soft transition-transform group-hover:-translate-y-0.5" />
                      <span className="text-sm font-bold text-white">اضغط لرفع الملفات</span>
                      <span className="text-[11px] text-white/45">صور أو PDF — حتى {6 - files.length} ملفات إضافية</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => handleFiles(e.target.files)}
                      />
                    </label>
                    {files.length > 0 && (
                      <ul className="mt-3 space-y-2">
                        {files.map((f, i) => (
                          <li key={`${f.file.name}-${i}`} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm">
                            <FileCheck2 className="size-4 shrink-0 text-emerald-400" />
                            <span className="min-w-0 flex-1 truncate text-white/80">{f.file.name}</span>
                            <button
                              type="button"
                              onClick={() => setFiles((arr) => arr.filter((_, idx) => idx !== i))}
                              aria-label="حذف الملف"
                              className="rounded-full p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-red-400"
                            >
                              <X className="size-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="btn-shine flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand text-base font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.98]"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="size-5 animate-spin" />
                        جارٍ إرسال الطلب…
                      </>
                    ) : (
                      <>
                        <Send className="size-5" />
                        إرسال طلب التقسيط
                      </>
                    )}
                  </Button>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-white/40">
                    <ShieldCheck className="size-3.5 text-emerald-400" />
                    بياناتك محمية — نستخدمها فقط لمراجعة طلب التقسيط.
                  </p>
                </div>
              </div>
            </FadeUp>
          </div>
        </section>

        {/* ================= FAQ ================= */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <FadeUp>
              <SectionHeading eyebrow="الأسئلة الشائعة" title="كل ما تحتاج معرفته" />
            </FadeUp>
            <div className="mt-10 space-y-3">
              {FAQS.map((f, i) => (
                <FaqItem key={f.q} q={f.q} a={f.a} index={i} />
              ))}
            </div>
            <FadeUp>
              <div className="mt-10 flex flex-col items-center gap-4 rounded-3xl border border-gold/30 bg-gold/8 p-8 text-center">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-gold-grad text-white shadow-brand-gold">
                  <MessageCircle className="size-5" />
                </span>
                <div>
                  <p className="font-display text-lg font-extrabold text-ink">لديك سؤال آخر؟</p>
                  <p className="mt-1 text-sm text-ink/55">راسلنا على واتساب وسنجيبك فوراً.</p>
                </div>
                <a
                  href={`https://wa.me/9647736317779?text=${encodeURIComponent("مرحباً تل بغداد 👋 لدي استفسار عن خدمة التقسيط")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-shine inline-flex items-center gap-2 rounded-full bg-[#25d366] px-7 py-3 text-sm font-bold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:brightness-110 active:scale-95"
                >
                  <MessageCircle className="size-4" />
                  راسلنا على واتساب
                </a>
              </div>
            </FadeUp>
          </div>
        </section>
      </main>

      <Footer />
      <CartDrawer />
      <FloatingWhatsApp />
    </motion.div>
  );
}

function FaqItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(index === 0);
  return (
    <div className="overflow-hidden rounded-2xl border border-ink/5 bg-white shadow-soft transition-all">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-start"
        aria-expanded={open}
      >
        <span className="font-display text-sm font-extrabold text-ink sm:text-base">{q}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-brand transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        className={`grid transition-all duration-300 ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden">
          <p className="border-t border-dashed border-ink/10 px-5 py-4 text-sm leading-relaxed text-ink/60">
            {a}
          </p>
        </div>
      </div>
    </div>
  );
}

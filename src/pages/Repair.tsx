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
import { GOVERNORATES, waCustomerLink } from "@/lib/orders-utils";
import {
  ACCESSORY_OPTIONS,
  DEVICE_TYPES,
  PROBLEM_CATEGORIES,
  WARRANTY_STATUSES,
  type RepairRequest,
} from "@/lib/repairs-utils";
import { qrDataUrl, repairTrackUrl } from "@/lib/repairs-utils";
import { StorefrontProvider } from "@/lib/storefront";
import { WishlistProvider } from "@/lib/wishlist";
import { useMutation } from "convex/react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Download,
  FileText,
  Gauge,
  Headset,
  Loader2,
  MapPin,
  MessageCircle,
  Microscope,
  PackageCheck,
  Phone,
  QrCode,
  SearchCheck,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  UploadCloud,
  User,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Static content                                                     */
/* ------------------------------------------------------------------ */

const PROCESS_STEPS = [
  {
    icon: ClipboardList,
    step: "01",
    title: "استلام الجهاز",
    text: "قدّم طلبك أو سلّمنا جهازك في الفرع — نصدر إيصال استلام فوراً.",
  },
  {
    icon: Microscope,
    step: "02",
    title: "الفحص والتشخيص",
    text: "يفحص فريقنا الفني جهازك مجاناً ويحدد العطل بدقة.",
  },
  {
    icon: MessageCircle,
    step: "03",
    title: "عرض السعر والموافقة",
    text: "نرسل لك عرض السعر عبر الهاتف أو واتساب — لا نبدأ العمل قبل موافقتك.",
  },
  {
    icon: Wrench,
    step: "04",
    title: "الإصلاح وفحص الجودة",
    text: "نصلح الجهاز بقطع أصلية ثم يخضع لفحص جودة شامل.",
  },
  {
    icon: PackageCheck,
    step: "05",
    title: "الاستلام والضمان",
    text: "نخبرك عند الجاهزية — تستلم جهازك مع ضمان على الصيانة.",
  },
];

const WHY_US = [
  {
    icon: BadgeCheck,
    title: "قطع أصلية",
    text: "نستخدم قطع غيار أصلية من الوكالات المعتمدة حصراً.",
  },
  {
    icon: ShieldCheck,
    title: "ضمان على الصيانة",
    text: "كل عملية صيانة مشمولة بضمان يغطي نفس العطل.",
  },
  {
    icon: Gauge,
    title: "تشخيص مجاني",
    text: "الفحص والتشخيص مجاني بالكامل — تدفع فقط عند الإصلاح.",
  },
  {
    icon: Clock,
    title: "سرعة الإنجاز",
    text: "معظم الأعطال الشائعة تُصلح خلال 24-48 ساعة.",
  },
  {
    icon: Headset,
    title: "دعم فني",
    text: "فريق دعم يتابع جهازك خطوة بخطوة ويبقيك على اطلاع.",
  },
  {
    icon: Truck,
    title: "استلام من كل المحافظات",
    text: "يمكن إرسال الجهاز إلينا من أي محافظة عبر شركات الشحن.",
  },
];

const FAQS = [
  {
    q: "كم يستغرق إصلاح الجهاز؟",
    a: "معظم الأعطال الشائعة (شاشة، بطارية، منفذ شحن) تُصلح خلال 24-48 ساعة. الأعطال المعقدة مثل اللوحة الأم قد تستغرق 3-7 أيام حسب توفر القطع.",
  },
  {
    q: "هل الفحص مجاني؟",
    a: "نعم، الفحص والتشخيص مجاني بالكامل. نقدم لك عرض سعر واضح قبل البدء بأي إصلاح، ولا نبدأ العمل إلا بعد موافقتك.",
  },
  {
    q: "هل أضمن سلامة بياناتي؟",
    a: "نحترم خصوصية بياناتك ولا نطلع على محتوى الجهاز. ننصح دائماً بأخذ نسخة احتياطية قبل تسليم الجهاز، ويمكنك طلب فحص الجهاز بحضورك.",
  },
  {
    q: "هل تستخدمون قطع أصلية؟",
    a: "نعم، نستخدم قطع غيار أصلية من الوكالات المعتمدة، ونعرض عليك دائماً خيارات القطع (أصلي / بديل عالي الجودة) مع سعر كل منها.",
  },
  {
    q: "هل يمكنني تتبع حالة إصلاح جهازي؟",
    a: "بالتأكيد! أدخل رقم طلب الصيانة ورقم هاتفك في صفحة «تتبع الصيانة» لترى مراحل الإصلاح مباشرة مع التحديثات والملاحظات.",
  },
  {
    q: "هل تصلحون أجهزة من خارج كربلاء؟",
    a: "نعم، يمكنك إرسال جهازك إلينا عبر شركات الشحن (أو زيارة الفرع)، وسنوافيك بالتحديثات هاتفياً وعبر واتساب حتى عودة الجهاز إليك.",
  },
];

/* ------------------------------------------------------------------ */
/*  Form state                                                         */
/* ------------------------------------------------------------------ */

interface RepairForm {
  fullName: string;
  phone: string;
  altPhone: string;
  governorate: string;
  city: string;
  address: string;
  deviceType: string;
  brand: string;
  model: string;
  color: string;
  serial: string;
  imei: string;
  warrantyStatus: string;
  purchaseDate: string;
  problemCategory: string;
  problemDescription: string;
  preferredContact: string;
  preferredPickup: string;
  preferredDate: string;
  notes: string;
}

const EMPTY_FORM: RepairForm = {
  fullName: "",
  phone: "",
  altPhone: "",
  governorate: "",
  city: "",
  address: "",
  deviceType: "",
  brand: "",
  model: "",
  color: "",
  serial: "",
  imei: "",
  warrantyStatus: "",
  purchaseDate: "",
  problemCategory: "",
  problemDescription: "",
  preferredContact: "",
  preferredPickup: "",
  preferredDate: "",
  notes: "",
};

type UploadBucket = "device" | "damage" | "invoice";

const UPLOAD_BUCKETS: { key: UploadBucket; label: string; hint: string }[] = [
  { key: "device", label: "صور الجهاز", hint: "صور الجهاز من جميع الجهات (اختياري)" },
  { key: "damage", label: "صور التلف", hint: "صور واضحة للمنطقة المتضررة (اختياري)" },
  { key: "invoice", label: "فاتورة الشراء", hint: "فاتورة الشراء أو الضمان إن وجدت (اختياري)" },
];

const CONTACT_METHODS = ["اتصال هاتفي", "واتساب", "أي طريقة"];
const PICKUP_OPTIONS = ["تسليم الجهاز للفرع", "استلام من المندوب"];
const ACCESSORY_PRESETS = ["الشاحن", "العلبة", "شريحة SIM", "غطاء الحماية"];

function normalizePhone(raw: string): string {
  let p = raw.replace(/\D/g, "");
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

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function RepairPage() {
  return (
    <StorefrontProvider>
      <CartProvider>
        <WishlistProvider>
          <RepairContent />
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}

function RepairContent() {
  const submitRequest = useMutation(api.repairs.submit);
  const requestUploadTicket = useMutation(api.uploads.requestUploadTicket);
  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl);

  const [form, setForm] = useState<RepairForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof RepairForm, string>>>({});
  const [accessories, setAccessories] = useState<string[]>([]);
  const [files, setFiles] = useState<Record<UploadBucket, { file: File }[]>>({
    device: [],
    damage: [],
    invoice: [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<RepairRequest | null>(null);
  const [qr, setQr] = useState<string>("");

  useEffect(() => {
    document.title = "الصيانة والإصلاح | تل بغداد للتقنيات الحديثة";
  }, []);

  // Generate the tracking QR when a request succeeds.
  useEffect(() => {
    if (!done) return;
    let cancelled = false;
    qrDataUrl(repairTrackUrl(done.requestNumber), 280)
      .then((url) => {
        if (!cancelled) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [done]);

  const set = (key: keyof RepairForm, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const totalFiles = useMemo(
    () => Object.values(files).reduce((sum, arr) => sum + arr.length, 0),
    [files],
  );

  const addFiles = (bucket: UploadBucket, list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list).slice(0, 4 - files[bucket].length);
    if (next.length === 0) return;
    setFiles((f) => ({ ...f, [bucket]: [...f[bucket], ...next.map((file) => ({ file }))] }));
  };

  const removeFile = (bucket: UploadBucket, index: number) => {
    setFiles((f) => ({ ...f, [bucket]: f[bucket].filter((_, i) => i !== index) }));
  };

  const toggleAccessory = (label: string) => {
    setAccessories((arr) =>
      arr.includes(label) ? arr.filter((a) => a !== label) : [...arr, label],
    );
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof RepairForm, string>> = {};
    if (form.fullName.trim().length < 3) next.fullName = "يرجى إدخال الاسم الكامل";
    if (!/^0\d{9,10}$/.test(normalizePhone(form.phone))) next.phone = "رقم غير صحيح — مثال: 07701234567";
    if (form.altPhone && !/^0\d{9,10}$/.test(normalizePhone(form.altPhone))) {
      next.altPhone = "رقم غير صحيح — مثال: 07701234567";
    }
    if (!form.governorate) next.governorate = "يرجى اختيار المحافظة";
    if (!form.city.trim()) next.city = "يرجى إدخال المدينة أو القضاء";
    if (!form.address.trim()) next.address = "يرجى إدخال العنوان";
    if (!form.deviceType) next.deviceType = "يرجى اختيار نوع الجهاز";
    if (!form.brand.trim()) next.brand = "يرجى إدخال ماركة الجهاز";
    if (!form.model.trim()) next.model = "يرجى إدخال موديل الجهاز";
    if (!form.problemCategory) next.problemCategory = "يرجى اختيار تصنيف المشكلة";
    if (form.problemDescription.trim().length < 10) {
      next.problemDescription = "يرجى وصف المشكلة بالتفصيل (10 أحرف على الأقل)";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const uploadFiles = async (): Promise<
    { storageId: string; name: string; type: string }[]
  > => {
    const uploaded: { storageId: string; name: string; type: string }[] = [];
    for (const [bucket, list] of Object.entries(files) as [UploadBucket, { file: File }[]][]) {
      for (const entry of list) {
        try {
          const ticket = await requestUploadTicket({ kind: "repair" });
          const postUrl = await generateUploadUrl({ token: ticket.token });
          const res = await fetch(postUrl, {
            method: "POST",
            headers: { "Content-Type": entry.file.type || "application/octet-stream" },
            body: entry.file,
          });
          if (!res.ok) throw new Error("فشل رفع الملف");
          const json = (await res.json()) as { storageId: string };
          uploaded.push({ storageId: json.storageId, name: entry.file.name, type: bucket });
        } catch {
          throw new Error(`تعذر رفع الملف "${entry.file.name}"`);
        }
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
      const imageFiles = await uploadFiles();
      const request = await submitRequest({
        customer: {
          fullName: form.fullName.trim(),
          phone: normalizePhone(form.phone),
          altPhone: form.altPhone ? normalizePhone(form.altPhone) : undefined,
          governorate: form.governorate,
          city: form.city.trim(),
          address: form.address.trim(),
          preferredContact: form.preferredContact || undefined,
          preferredPickup: form.preferredPickup || undefined,
          preferredDate: form.preferredDate || undefined,
        },
        device: {
          type: form.deviceType,
          brand: form.brand.trim(),
          model: form.model.trim(),
          color: form.color.trim() || undefined,
          serial: form.serial.trim() || undefined,
          imei: form.imei.trim() || undefined,
          warrantyStatus: form.warrantyStatus || undefined,
          purchaseDate: form.purchaseDate || undefined,
        },
        problem: {
          category: form.problemCategory,
          description: form.problemDescription.trim(),
          accessories: accessories.length > 0 ? accessories : undefined,
        },
        notes: form.notes.trim() || undefined,
        imageFiles,
      });
      if (!request) throw new Error("تعذر إرسال الطلب");
      setDone(request);
      window.scrollTo({ top: 0, behavior: "smooth" });
      toast.success("تم استلام طلب الصيانة بنجاح 🎉");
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
        <main className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col items-center gap-6 px-4 py-24 text-center">
          <span className="flex size-24 items-center justify-center rounded-full bg-emerald-600/10 ring-8 ring-emerald-600/5">
            <CheckCircle2 className="size-12 text-emerald-600" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-extrabold text-ink">
              تم استلام طلب الصيانة بنجاح 🎉
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink/55">
              احتفظ برقم الطلب ورمز QR أدناه — ستتلقى اتصالاً من فريقنا خلال 24 ساعة
              عمل لتأكيد المواعيد والتفاصيل.
            </p>
          </div>

          <div className="w-full rounded-3xl border border-ink/5 bg-mist p-6 shadow-soft sm:p-8">
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center sm:gap-10">
              {/* QR */}
              <div className="flex flex-col items-center gap-2">
                <div className="rounded-2xl bg-white p-3 shadow-soft ring-1 ring-gold/30">
                  {qr ? (
                    <img
                      src={qr}
                      alt="رمز QR لمتابعة الصيانة"
                      className="size-36 object-contain"
                    />
                  ) : (
                    <span className="flex size-36 items-center justify-center text-ink/30">
                      <QrCode className="size-10 animate-pulse" />
                    </span>
                  )}
                </div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink/45">
                  <QrCode className="size-3.5 text-brand" />
                  امسحه لمتابعة حالة الصيانة
                </p>
              </div>

              {/* Details */}
              <div className="w-full max-w-xs text-start">
                <p className="text-xs text-ink/45">رقم طلب الصيانة</p>
                <p className="font-display mt-1 text-2xl font-black tracking-wide text-brand">
                  {done.requestNumber}
                </p>
                <div className="mt-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-ink/55">الجهاز</span>
                    <span className="font-bold text-ink">
                      {done.device.brand} {done.device.model}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-ink/55">نوع المشكلة</span>
                    <span className="font-bold text-ink">{done.problem.category}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-600/8 px-3 py-2">
                    <span className="flex items-center gap-1.5 text-ink/60">
                      <Clock className="size-4 text-emerald-600" />
                      الاستجابة المتوقعة
                    </span>
                    <span className="font-bold text-emerald-700">خلال 24 ساعة عمل</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to={`/repair-track?number=${encodeURIComponent(done.requestNumber)}`}
              className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-brand px-7 py-3.5 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-95"
            >
              <SearchCheck className="size-4" />
              تتبع حالة الصيانة
            </Link>
            <a
              href={waCustomerLink(
                done.customer.phone,
                `مرحباً، أرسلت طلب صيانة برقم ${done.requestNumber} وأرغب بمتابعته`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25d366] px-7 py-3.5 text-sm font-bold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:brightness-110 active:scale-95"
            >
              <MessageCircle className="size-4" />
              متابعة عبر واتساب
            </a>
          </div>
        </main>
        <Footer />
        <CartDrawer />
        <FloatingWhatsApp />
      </motion.div>
    );
  }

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
                  <Wrench className="size-4" />
                  مركز الصيانة المعتمد
                </span>
              </FadeUp>
              <FadeUp delay={0.08}>
                <h1 className="font-display mt-5 text-4xl font-extrabold leading-tight sm:text-5xl">
                  صيانة احترافية <span className="text-gold-brand-grad">بقطع أصلية</span>
                </h1>
              </FadeUp>
              <FadeUp delay={0.16}>
                <p className="mt-5 max-w-lg text-base leading-relaxed text-white/60 sm:text-lg">
                  نصلح الهواتف واللابتوبات والأجهزة اللوحية والساعات الذكية.
                  تشخيص مجاني، عرض سعر واضح قبل أي إصلاح، وضمان على كل عملية صيانة.
                </p>
              </FadeUp>
              <FadeUp delay={0.24}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <a
                    href="#request"
                    className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-brand px-8 py-4 text-base font-bold text-white shadow-brand transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.97]"
                  >
                    احجز صيانة الآن
                  </a>
                  <Link
                    to="/repair-track"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-8 py-4 text-base font-bold text-white backdrop-blur transition-all duration-300 hover:border-gold/50 hover:bg-white/10 active:scale-[0.97]"
                  >
                    <SearchCheck className="size-5 text-gold-soft" />
                    تتبع الصيانة
                  </Link>
                </div>
              </FadeUp>
              <FadeUp delay={0.32}>
                <div className="mt-10 grid max-w-md grid-cols-3 gap-4">
                  {[
                    ["100%", "قطع أصلية"],
                    ["مجاني", "التشخيص"],
                    ["ضمان", "على الصيانة"],
                  ].map(([v, l]) => (
                    <div key={l} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
                      <p className="font-display text-xl font-black text-gold-soft">{v}</p>
                      <p className="mt-1 text-[11px] text-white/55">{l}</p>
                    </div>
                  ))}
                </div>
              </FadeUp>
            </div>

            {/* Device types card */}
            <FadeUp delay={0.15} className="w-full">
              <div className="glass-dark rounded-[1.75rem] p-7 shadow-lift ring-1 ring-gold/30">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-gold-grad text-ink shadow-gold">
                    <Smartphone className="size-5" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-extrabold text-white">نصلح كل الأجهزة</p>
                    <p className="text-xs text-white/50">تشخيص مجاني لجميع الماركات</p>
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {DEVICE_TYPES.map((d) => (
                    <div
                      key={d.value}
                      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 transition-colors hover:border-gold/40"
                    >
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                      <span className="text-sm font-bold text-white">{d.label}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-6 rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
                  <p className="flex items-center gap-2 text-sm text-white/70">
                    <Store className="size-4 text-gold-soft" />
                    فرعنا في كربلاء — شارع النقيب، قرب فلكة التربية
                  </p>
                  <p className="mt-2 flex items-center gap-2 text-xs text-white/45">
                    <Truck className="size-3.5" />
                    يمكن إرسال الجهاز من أي محافظة عبر شركات الشحن
                  </p>
                </div>
              </div>
            </FadeUp>
          </div>
        </section>

        {/* ================= PROCESS TIMELINE ================= */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeUp>
              <SectionHeading
                eyebrow="خطوات الصيانة"
                title="من الاستلام حتى الاستلام"
                text="رحلة جهازك معنا شفافة بالكامل — يمكنك تتبعها لحظة بلحظة."
              />
            </FadeUp>
            <div className="relative mt-14">
              {/* connector line (desktop) */}
              <div className="absolute inset-x-8 top-7 hidden h-0.5 bg-gradient-to-l from-brand via-gold to-brand opacity-20 lg:block" />
              <div className="grid gap-10 lg:grid-cols-5 lg:gap-4">
                {PROCESS_STEPS.map((s, i) => (
                  <FadeUp key={s.title} delay={i * 0.08}>
                    <div className="group relative text-center">
                      <span className="relative z-10 mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lift">
                        <s.icon className="size-6" />
                      </span>
                      <span className="font-display mx-auto mt-4 block text-4xl font-black text-gold/25">
                        {s.step}
                      </span>
                      <h3 className="font-display mt-2 text-base font-extrabold text-ink">{s.title}</h3>
                      <p className="mx-auto mt-2 max-w-[15rem] text-[13px] leading-relaxed text-ink/55">
                        {s.text}
                      </p>
                    </div>
                  </FadeUp>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================= WHY US ================= */}
        <section className="bg-mist py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeUp>
              <SectionHeading
                eyebrow="لماذا تل بغداد؟"
                title="مميزات خدمة الصيانة"
                text="فريق فني معتمد، قطع أصلية، وشفافية كاملة في الأسعار والوقت."
              />
            </FadeUp>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {WHY_US.map((w, i) => (
                <FadeUp key={w.title} delay={i * 0.06}>
                  <div className="group h-full rounded-3xl border border-ink/5 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-gold">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-gold-grad text-white shadow-brand-gold transition-transform duration-300 group-hover:scale-110">
                      <w.icon className="size-5" />
                    </span>
                    <h3 className="font-display mt-5 text-base font-extrabold text-ink">{w.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink/55">{w.text}</p>
                  </div>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        {/* ================= REQUEST FORM ================= */}
        <section id="request" className="scroll-mt-24 bg-ink py-20 text-white sm:py-24">
          <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <FadeUp>
              <div className="text-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-bold text-gold-soft">
                  <Send className="size-3.5" />
                  نموذج حجز الصيانة
                </span>
                <h2 className="font-display mt-4 text-3xl font-extrabold sm:text-4xl">
                  احجز صيانة <span className="text-gold-brand-grad">لجهازك الآن</span>
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/55">
                  املأ بيانات الجهاز والمشكلة بالتفصيل — كلما كانت التفاصيل أوضح،
                  سارعنا في التشخيص والإصلاح.
                </p>
              </div>
            </FadeUp>

            <FadeUp delay={0.1}>
              <div className="glass-dark mt-10 rounded-[1.75rem] p-6 ring-1 ring-gold/25 sm:p-8">
                {/* ---- Customer info ---- */}
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-white">
                      <User className="size-4 text-gold-soft" />
                      بيانات العميل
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
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">
                      هاتف بديل <span className="font-normal text-white/35">(اختياري)</span>
                    </Label>
                    <Input
                      dir="ltr"
                      inputMode="tel"
                      value={form.altPhone}
                      onChange={(e) => set("altPhone", e.target.value)}
                      placeholder="07701234567"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.altPhone ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.altPhone && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.altPhone}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">المحافظة *</Label>
                    <select
                      value={form.governorate}
                      onChange={(e) => set("governorate", e.target.value)}
                      className={`h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50 ${errors.governorate ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    >
                      <option value="" className="bg-ink text-white">اختر المحافظة…</option>
                      {GOVERNORATES.map((g) => (
                        <option key={g} value={g} className="bg-ink text-white">{g}</option>
                      ))}
                    </select>
                    {errors.governorate && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.governorate}</p>}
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

                  {/* ---- Device info ---- */}
                  <div className="sm:col-span-2 mt-2">
                    <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-white">
                      <Smartphone className="size-4 text-gold-soft" />
                      بيانات الجهاز
                    </p>
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">نوع الجهاز *</Label>
                    <select
                      value={form.deviceType}
                      onChange={(e) => set("deviceType", e.target.value)}
                      className={`h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50 ${errors.deviceType ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    >
                      <option value="" className="bg-ink text-white">اختر نوع الجهاز…</option>
                      {DEVICE_TYPES.map((d) => (
                        <option key={d.value} value={d.value} className="bg-ink text-white">{d.label}</option>
                      ))}
                    </select>
                    {errors.deviceType && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.deviceType}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">الماركة *</Label>
                    <Input
                      value={form.brand}
                      onChange={(e) => set("brand", e.target.value)}
                      placeholder="مثال: Apple / Samsung / Xiaomi"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.brand ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.brand && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.brand}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">الموديل *</Label>
                    <Input
                      value={form.model}
                      onChange={(e) => set("model", e.target.value)}
                      placeholder="مثال: iPhone 13 Pro / S23 Ultra"
                      className={`h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.model ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.model && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.model}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">
                      لون الجهاز <span className="font-normal text-white/35">(اختياري)</span>
                    </Label>
                    <Input
                      value={form.color}
                      onChange={(e) => set("color", e.target.value)}
                      placeholder="مثال: أسود / أزرق"
                      className="h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50"
                    />
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">
                      الرقم التسلسلي / IMEI <span className="font-normal text-white/35">(اختياري)</span>
                    </Label>
                    <Input
                      dir="ltr"
                      value={form.imei || form.serial}
                      onChange={(e) => {
                        set("imei", e.target.value);
                        set("serial", "");
                      }}
                      placeholder="اتصل بـ *#06# لمعرفة IMEI"
                      className="h-11 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50"
                    />
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">حالة الضمان</Label>
                    <select
                      value={form.warrantyStatus}
                      onChange={(e) => set("warrantyStatus", e.target.value)}
                      className="h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50"
                    >
                      <option value="" className="bg-ink text-white">اختر…</option>
                      {WARRANTY_STATUSES.map((w) => (
                        <option key={w} value={w} className="bg-ink text-white">{w}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">
                      تاريخ الشراء <span className="font-normal text-white/35">(اختياري)</span>
                    </Label>
                    <Input
                      dir="rtl"
                      type="date"
                      value={form.purchaseDate}
                      onChange={(e) => set("purchaseDate", e.target.value)}
                      className="h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white [color-scheme:dark] focus:border-gold/50"
                    />
                  </div>

                  {/* ---- Problem ---- */}
                  <div className="sm:col-span-2 mt-2">
                    <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-white">
                      <Wrench className="size-4 text-gold-soft" />
                      تفاصيل المشكلة
                    </p>
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">تصنيف المشكلة *</Label>
                    <select
                      value={form.problemCategory}
                      onChange={(e) => set("problemCategory", e.target.value)}
                      className={`h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50 ${errors.problemCategory ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    >
                      <option value="" className="bg-ink text-white">اختر تصنيف المشكلة…</option>
                      {PROBLEM_CATEGORIES.map((c) => (
                        <option key={c} value={c} className="bg-ink text-white">{c}</option>
                      ))}
                    </select>
                    {errors.problemCategory && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.problemCategory}</p>}
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">طريقة التواصل المفضلة</Label>
                    <select
                      value={form.preferredContact}
                      onChange={(e) => set("preferredContact", e.target.value)}
                      className="h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50"
                    >
                      <option value="" className="bg-ink text-white">اختر…</option>
                      {CONTACT_METHODS.map((c) => (
                        <option key={c} value={c} className="bg-ink text-white">{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">وصف المشكلة بالتفصيل *</Label>
                    <Textarea
                      rows={4}
                      value={form.problemDescription}
                      onChange={(e) => set("problemDescription", e.target.value)}
                      placeholder="مثال: الشاشة انكسرت بعد سقوط الجهاز، اللمس يعمل في النصف العلوي فقط…"
                      className={`rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50 ${errors.problemDescription ? "border-brand/70 ring-2 ring-brand/30" : ""}`}
                    />
                    {errors.problemDescription && <p className="mt-1 text-[11px] font-semibold text-red-400">{errors.problemDescription}</p>}
                  </div>

                  {/* Accessories received */}
                  <div className="sm:col-span-2">
                    <Label className="mb-2 block text-xs font-bold text-white/60">
                      الإكسسوارات المستلمة مع الجهاز <span className="font-normal text-white/35">(اختياري)</span>
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {ACCESSORY_PRESETS.map((a) => {
                        const active = accessories.includes(a);
                        return (
                          <button
                            key={a}
                            type="button"
                            onClick={() => toggleAccessory(a)}
                            className={`rounded-full border px-4 py-2 text-sm font-bold transition-all ${
                              active
                                ? "border-gold bg-gold-grad text-ink shadow-gold"
                                : "border-white/15 bg-white/5 text-white/70 hover:border-gold/40"
                            }`}
                          >
                            {a}
                          </button>
                        );
                      })}
                      {ACCESSORY_OPTIONS.filter((o) => !ACCESSORY_PRESETS.includes(o)).map((a) => {
                        const active = accessories.includes(a);
                        return (
                          <button
                            key={a}
                            type="button"
                            onClick={() => toggleAccessory(a)}
                            className={`rounded-full border px-4 py-2 text-sm font-bold transition-all ${
                              active
                                ? "border-gold bg-gold-grad text-ink shadow-gold"
                                : "border-white/15 bg-white/5 text-white/70 hover:border-gold/40"
                            }`}
                          >
                            {a}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pickup + preferred date */}
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">طريقة التسليم</Label>
                    <select
                      value={form.preferredPickup}
                      onChange={(e) => set("preferredPickup", e.target.value)}
                      className="h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none transition-colors focus:border-gold/50"
                    >
                      <option value="" className="bg-ink text-white">اختر…</option>
                      {PICKUP_OPTIONS.map((p) => (
                        <option key={p} value={p} className="bg-ink text-white">{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">
                      التاريخ المفضل <span className="font-normal text-white/35">(اختياري)</span>
                    </Label>
                    <Input
                      dir="rtl"
                      type="date"
                      value={form.preferredDate}
                      onChange={(e) => set("preferredDate", e.target.value)}
                      className="h-11 rounded-xl border-white/15 bg-white/10 text-sm text-white [color-scheme:dark] focus:border-gold/50"
                    />
                  </div>

                  {/* Notes */}
                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs font-bold text-white/60">
                      ملاحظات إضافية <span className="font-normal text-white/35">(اختياري)</span>
                    </Label>
                    <Textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => set("notes", e.target.value)}
                      placeholder="أي معلومات تساعد الفني…"
                      className="rounded-xl border-white/15 bg-white/10 text-sm text-white placeholder:text-white/30 focus:border-gold/50"
                    />
                  </div>

                  {/* Uploads */}
                  <div className="sm:col-span-2">
                    <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-white">
                      <UploadCloud className="size-4 text-gold-soft" />
                      الصور والمرفقات
                    </p>
                    <div className="grid gap-4 sm:grid-cols-3">
                      {UPLOAD_BUCKETS.map((bucket) => (
                        <div key={bucket.key}>
                          <label className="group flex h-full min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/20 bg-white/5 px-4 py-5 text-center transition-all hover:border-gold/50 hover:bg-white/8">
                            <UploadCloud className="size-7 text-gold-soft transition-transform group-hover:-translate-y-0.5" />
                            <span className="text-sm font-bold text-white">{bucket.label}</span>
                            <span className="text-[10.5px] leading-relaxed text-white/45">{bucket.hint}</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*,.pdf"
                              className="hidden"
                              onChange={(e) => addFiles(bucket.key, e.target.files)}
                            />
                          </label>
                          {files[bucket.key].length > 0 && (
                            <ul className="mt-2 space-y-1.5">
                              {files[bucket.key].map((f, i) => (
                                <li key={`${f.file.name}-${i}`} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11.5px]">
                                  <FileText className="size-3.5 shrink-0 text-emerald-400" />
                                  <span className="min-w-0 flex-1 truncate text-white/75" dir="ltr">{f.file.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => removeFile(bucket.key, i)}
                                    aria-label="حذف الملف"
                                    className="rounded-full p-0.5 text-white/40 transition-colors hover:bg-white/10 hover:text-red-400"
                                  >
                                    <X className="size-3.5" />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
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
                        جارٍ إرسال الطلب… ({totalFiles} ملف)
                      </>
                    ) : (
                      <>
                        <Send className="size-5" />
                        إرسال طلب الصيانة
                      </>
                    )}
                  </Button>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-white/40">
                    <ShieldCheck className="size-3.5 text-emerald-400" />
                    بياناتك محمية — نستخدمها فقط لمتابعة طلب الصيانة.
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
                  <MapPin className="size-5" />
                </span>
                <div>
                  <p className="font-display text-lg font-extrabold text-ink">تفضل بزيارتنا في الفرع</p>
                  <p className="mt-1 text-sm text-ink/55">
                    كربلاء — شارع النقيب، قرب فلكة التربية · يومياً 9 صباحاً - 10 مساءً
                  </p>
                </div>
                <a
                  href="tel:+9647736317779"
                  className="btn-shine inline-flex items-center gap-2 rounded-full bg-brand px-7 py-3 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-95"
                >
                  <Phone className="size-4" />
                  اتصل: 07736317779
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

import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CartDrawer from "@/components/store/CartDrawer";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import Navbar from "@/components/store/Navbar";
import { FadeUp } from "@/components/store/Section";
import { CartProvider } from "@/lib/cart";
import { StorefrontProvider } from "@/lib/storefront";
import { WishlistProvider } from "@/lib/wishlist";
import {
  claimStatusMeta,
  formatWarrantyDate,
  formatWarrantyDateTime,
  printWarrantyCertificate,
  timelineLabel,
  WARRANTY_STATUS_LABELS,
  warrantyDaysRemaining,
  warrantyStatusMeta,
  type WarrantyClaimDoc,
  type WarrantyDoc,
} from "@/lib/warranties-utils";
import { qrDataUrl } from "@/lib/repairs-utils";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileText,
  History,
  Loader2,
  PackageCheck,
  Phone,
  Printer,
  QrCode,
  ScanSearch,
  SearchCheck,
  ShieldCheck,
  ShieldQuestion,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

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
      {text && (
        <p className="mt-3 text-sm leading-relaxed text-ink/55 sm:text-base">
          {text}
        </p>
      )}
    </div>
  );
}

function CoverageItem({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-ink/5 bg-white p-4 shadow-soft">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700">
        <CheckCircle2 className="size-5" />
      </span>
      <div>
        <p className="text-sm font-extrabold text-ink">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink/55">{text}</p>
      </div>
    </div>
  );
}

function WarrantyResult({
  warranty,
  claims,
}: {
  warranty: WarrantyDoc;
  claims: WarrantyClaimDoc[];
}) {
  const [qr, setQr] = useState("");
  const meta = warrantyStatusMeta(warranty.status);
  const remaining = warrantyDaysRemaining(warranty);
  const hasClaims = claims.length > 0;

  useEffect(() => {
    let cancelled = false;
    qrDataUrl(
      `${window.location.origin}/warranty?number=${encodeURIComponent(
        warranty.warrantyNumber,
      )}`,
      260,
    )
      .then((url) => {
        if (!cancelled) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [warranty.warrantyNumber]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mx-auto max-w-5xl"
    >
      {/* Status hero */}
      <div className="relative overflow-hidden rounded-[1.75rem] bg-ink p-7 text-white shadow-lift ring-1 ring-gold/25 sm:p-9">
        <div className="pointer-events-none absolute inset-0">
          <div className="bg-brand-gold-grad absolute inset-x-0 top-0 h-1" />
          <div className="absolute -top-24 left-1/4 h-64 w-64 rounded-full bg-brand/25 blur-[110px]" />
          <div className="absolute -bottom-20 right-1/5 h-56 w-56 rounded-full bg-gold/15 blur-[100px]" />
        </div>
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-5">
            <span
              className={`flex size-16 shrink-0 items-center justify-center rounded-2xl ring-1 ${meta.badge} bg-white/10`}
            >
              {warranty.status === "active" ? (
                <ShieldCheck className="size-8 text-emerald-400" />
              ) : warranty.status === "expiring_soon" ? (
                <CalendarClock className="size-8 text-gold-soft" />
              ) : warranty.status === "expired" ? (
                <XCircle className="size-8 text-ink/50" />
              ) : (
                <ShieldQuestion className="size-8 text-red-400" />
              )}
            </span>
            <div>
              <p className="text-xs text-white/50">رقم شهادة الضمان</p>
              <p className="font-display mt-1 text-2xl font-black tracking-wide text-white sm:text-3xl">
                {warranty.warrantyNumber}
              </p>
              <span
                className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${meta.badge}`}
              >
                <span className={`size-1.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-6 lg:gap-10">
            {warranty.status !== "void" && (
              <div className="text-center">
                <p className="text-[11px] text-white/45">الأيام المتبقية</p>
                <p className="font-display mt-1 text-4xl font-black text-gold-soft">
                  {remaining}
                </p>
                <p className="text-[11px] font-bold text-white/50">يوم</p>
              </div>
            )}
            <div className="text-center">
              <p className="text-[11px] text-white/45">نهاية الضمان</p>
              <p className="font-display mt-1 text-lg font-extrabold text-white">
                {formatWarrantyDate(warranty.warrantyEndDate)}
              </p>
              <p className="mt-1 text-[11px] text-white/50">
                مدة {warranty.warrantyMonths} شهر
              </p>
            </div>
            {qr && (
              <div className="hidden rounded-2xl bg-white p-2.5 ring-1 ring-gold/40 sm:block">
                <img
                  src={qr}
                  alt="رمز QR للضمان"
                  className="size-24 object-contain"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Product + customer */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-3xl border border-ink/5 bg-white p-6 shadow-soft">
            <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-ink">
              <PackageCheck className="size-4 text-brand-deep" />
              معلومات المنتج والفواتير
            </p>
            <div className="flex flex-col gap-5 sm:flex-row">
              {warranty.productImage && (
                <img
                  src={warranty.productImage}
                  alt={warranty.productName}
                  className="size-24 shrink-0 rounded-2xl border border-ink/5 object-cover"
                />
              )}
              <dl className="flex-1 space-y-2.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">المنتج</dt>
                  <dd className="font-bold text-ink">{warranty.productName}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">الماركة</dt>
                  <dd className="font-bold text-ink">{warranty.brand || "—"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">IMEI / سيريل</dt>
                  <dd dir="ltr" className="font-bold text-ink">
                    {warranty.serialNumber || "غير مسجل"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">رقم الفاتورة</dt>
                  <dd className="font-display font-bold text-brand-deep">
                    {warranty.invoiceNumber}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">تاريخ الشراء</dt>
                  <dd className="font-bold text-ink">
                    {formatWarrantyDate(warranty.purchaseDate)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">العميل</dt>
                  <dd className="font-bold text-ink">{warranty.customerName}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Covered services */}
          <div>
            <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-ink">
              <BadgeCheck className="size-4 text-gold-deep" />
              ما يشمله الضمان
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <CoverageItem
                title="عيوب التصنيع"
                text="أعطال المكونات الداخلية الناتجة عن عيب مصنعي خلال فترة الضمان."
              />
              <CoverageItem
                title="قطع الغيار الأصلية"
                text="استبدال القطع التالفة بقطع أصلية من الوكالات المعتمدة."
              />
              <CoverageItem
                title="أجر الصيانة"
                text="أجور الفحص والصيانة مشمولة بالكامل ضمن فترة الضمان."
              />
              <CoverageItem
                title="الدعم الفني"
                text="استشارات ومتابعة مجانية طوال فترة الضمان."
              />
            </div>
            {warranty.terms && (
              <div className="mt-4 rounded-2xl border border-gold/25 bg-gold/6 p-5 text-[13px] leading-relaxed text-ink/65">
                <span className="font-display font-extrabold text-ink">
                  شروط الضمان:{" "}
                </span>
                {warranty.terms}
              </div>
            )}
          </div>

          {/* Repair / claim history */}
          <div className="rounded-3xl border border-ink/5 bg-white p-6 shadow-soft">
            <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-ink">
              <Wrench className="size-4 text-brand-deep" />
              سجل المطالبات والإصلاح
            </p>
            {!hasClaims ? (
              <p className="rounded-2xl border border-dashed border-ink/15 bg-mist px-4 py-8 text-center text-sm text-muted-foreground">
                لا توجد مطالبات سابقة على هذا الضمان — الجهاز بحالة جيدة 👍
              </p>
            ) : (
              <div className="space-y-3">
                {claims.map((c) => {
                  const cm = claimStatusMeta(c.status);
                  return (
                    <div
                      key={c._id}
                      className="rounded-2xl border border-ink/5 bg-mist p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-display text-sm font-extrabold text-brand-deep">
                            {c.claimNumber}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${cm.badge}`}
                          >
                            <span className={`size-1.5 rounded-full ${cm.dot}`} />
                            {cm.label}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {formatWarrantyDateTime(c._creationTime)}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-ink/70">
                        {c.issue}
                      </p>
                      {c.diagnosis && (
                        <p className="mt-2 text-xs text-ink/55">
                          <span className="font-bold text-ink">التشخيص: </span>
                          {c.diagnosis}
                        </p>
                      )}
                      {c.resolution && (
                        <p className="mt-1 text-xs text-ink/55">
                          <span className="font-bold text-ink">المعالجة: </span>
                          {c.resolution}
                        </p>
                      )}
                      {c.assignedName && (
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          الموظف المسؤول: {c.assignedName}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Timeline + QR */}
        <div className="space-y-6">
          <div className="rounded-3xl border border-ink/5 bg-white p-6 shadow-soft">
            <p className="font-display mb-4 flex items-center gap-2 text-sm font-extrabold text-ink">
              <History className="size-4 text-gold-deep" />
              مسار الضمان
            </p>
            {(warranty.timeline ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">لا يوجد سجل بعد.</p>
            ) : (
              <div>
                {[...(warranty.timeline ?? [])]
                  .reverse()
                  .map((e, i, arr) => (
                    <div
                      key={e.at + e.status}
                      className="relative flex gap-3 pb-5 last:pb-0"
                    >
                      {i < arr.length - 1 && (
                        <span className="absolute top-5 right-[7px] bottom-0 w-px bg-ink/10" />
                      )}
                      <span className="mt-1.5 size-3.5 shrink-0 rounded-full bg-brand-gold-grad ring-4 ring-white" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold text-ink">
                          {timelineLabel(e.status)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatWarrantyDateTime(e.at)}
                          {e.byName ? ` — ${e.byName}` : ""}
                        </p>
                        {e.note && (
                          <p className="mt-1 text-[11px] leading-relaxed text-ink/55">
                            {e.note}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-ink/5 bg-white p-6 text-center shadow-soft">
            <p className="font-display mb-4 flex items-center justify-center gap-2 text-sm font-extrabold text-ink">
              <QrCode className="size-4 text-brand-deep" />
              رمز التحقق
            </p>
            <div className="mx-auto w-fit rounded-2xl bg-mist p-3 ring-1 ring-gold/30">
              {qr ? (
                <img
                  src={qr}
                  alt="رمز QR للضمان"
                  className="size-36 object-contain"
                />
              ) : (
                <span className="flex size-36 items-center justify-center text-ink/25">
                  <Loader2 className="size-8 animate-spin" />
                </span>
              )}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ink/45">
              امسح الرمز للتحقق من صحة الضمان في أي وقت
            </p>
            <Button
              type="button"
              onClick={() => printWarrantyCertificate(warranty, claims)}
              className="mt-5 h-12 w-full gap-2 rounded-full bg-brand text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-95"
            >
              <Printer className="size-4" />
              طباعة شهادة الضمان
            </Button>
            <a
              href={`tel:${warranty.customerPhone}`}
              className="mt-2.5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-ink/10 text-sm font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
            >
              <Phone className="size-4" />
              التواصل مع المتجر
            </a>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function LookupForm({
  initialNumber,
  onLookup,
}: {
  initialNumber?: string;
  onLookup: (args: {
    phone: string;
    warrantyNumber?: string;
    invoiceNumber?: string;
  }) => void;
}) {
  const [mode, setMode] = useState<"number" | "invoice">("number");
  const [warrantyNumber, setWarrantyNumber] = useState(initialNumber ?? "");
  const [phone, setPhone] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");

  const submit = () => {
    if (!/^0\d{9,10}$/.test(phone.replace(/\s/g, ""))) {
      toast.error("يرجى إدخال رقم هاتف صحيح — مثال: 07701234567");
      return;
    }
    if (mode === "number") {
      if (!warrantyNumber.trim()) {
        toast.error("يرجى إدخال رقم الضمان");
        return;
      }
      onLookup({
        warrantyNumber: warrantyNumber.trim(),
        phone: phone.replace(/\s/g, ""),
      });
    } else {
      if (!invoiceNumber.trim()) {
        toast.error("يرجى إدخال رقم الفاتورة");
        return;
      }
      onLookup({
        phone: phone.replace(/\s/g, ""),
        invoiceNumber: invoiceNumber.trim(),
      });
    }
  };

  return (
    <div className="glass-dark w-full rounded-[1.75rem] p-6 ring-1 ring-gold/25 sm:p-8">
      {/* Mode tabs */}
      <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1.5">
        {(
          [
            { value: "number", label: "بحث برقم الضمان", icon: ScanSearch },
            { value: "invoice", label: "الهاتف + رقم الفاتورة", icon: FileText },
          ] as const
        ).map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setMode(t.value)}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition-all ${
              mode === t.value
                ? "bg-brand text-white shadow-brand"
                : "text-white/60 hover:text-white"
            }`}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {mode === "number" ? (
          <div>
            <Label className="mb-1.5 block text-xs font-bold text-white/60">
              رقم شهادة الضمان
            </Label>
            <Input
              dir="ltr"
              value={warrantyNumber}
              onChange={(e) => setWarrantyNumber(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="مثال: TB-WRN-1001"
              className="h-12 rounded-xl border-white/15 bg-white/10 text-end text-sm font-bold text-white placeholder:text-white/30 focus:border-gold/50"
            />
            <p className="mt-2 text-[11px] text-white/40">
              ستجده في شهادة الضمان التي تصلك عند استلام طلبك، أو في رسالة التفعيل.
            </p>
            <div className="mt-4">
              <Label className="mb-1.5 block text-xs font-bold text-white/60">
                رقم الهاتف المستخدم عند الشراء
              </Label>
              <Input
                dir="ltr"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="07701234567"
                className="h-12 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50"
              />
              <p className="mt-2 text-[11px] text-white/40">
                مطلوب لإثبات الملكية — يجب أن يطابق الهاتف المسجل على الشهادة.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label className="mb-1.5 block text-xs font-bold text-white/60">
                رقم الهاتف المستخدم في الطلب
              </Label>
              <Input
                dir="ltr"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="07701234567"
                className="h-12 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50"
              />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs font-bold text-white/60">
                رقم الفاتورة
              </Label>
              <Input
                dir="ltr"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="مثال: TB-1001"
                className="h-12 rounded-xl border-white/15 bg-white/10 text-end text-sm text-white placeholder:text-white/30 focus:border-gold/50"
              />
            </div>
          </div>
        )}

        <Button
          type="button"
          onClick={submit}
          className="btn-shine mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-brand py-3.5 text-base font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.98]"
        >
          <SearchCheck className="size-5" />
          تحقق من الضمان
        </Button>
      </div>
    </div>
  );
}

export default function WarrantyPage() {
  const [params] = useSearchParams();
  // A warranty number alone (e.g. from a QR scan) never reveals a certificate —
  // it only pre-fills the form. The phone used at purchase is the ownership
  // proof the server requires, so no lookup ever starts without it.
  const initialNumber = params.get("number") ?? undefined;
  const [lookupArgs, setLookupArgs] = useState<
    { phone: string; warrantyNumber?: string; invoiceNumber?: string } | null
  >(null);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    document.title = "التحقق من الضمان | تل بغداد للتقنيات الحديثة";
  }, []);

  const result = useQuery(
    api.warranties.lookup,
    lookupArgs ?? "skip",
  );

  const searching = lookupArgs !== null && result === undefined && !attempted;

  const handleLookup = (args: {
    phone: string;
    warrantyNumber?: string;
    invoiceNumber?: string;
  }) => {
    setLookupArgs(args);
    setAttempted(false);
  };

  return (
    <StorefrontProvider>
      <CartProvider>
        <WishlistProvider>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="min-h-screen overflow-x-clip bg-white text-ink"
          >
            <Navbar />

            <main>
              {/* ================= HERO + LOOKUP ================= */}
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
                        <ShieldCheck className="size-4" />
                        الضمان الرسمي المعتمد
                      </span>
                    </FadeUp>
                    <FadeUp delay={0.08}>
                      <h1 className="font-display mt-5 text-4xl font-extrabold leading-tight sm:text-5xl">
                        تحقق من ضمانك{" "}
                        <span className="text-gold-brand-grad">في ثوانٍ</span>
                      </h1>
                    </FadeUp>
                    <FadeUp delay={0.16}>
                      <p className="mt-5 max-w-lg text-base leading-relaxed text-white/60 sm:text-lg">
                        كل منتج تشتريه من تل بغداد يُفعَّل له ضمان إلكتروني تلقائياً
                        عند استلام الطلب. أدخل رقم الضمان أو بياناتك للتحقق من
                        الحالة والمدة والمطالبات.
                      </p>
                    </FadeUp>
                    <FadeUp delay={0.24}>
                      <div className="mt-8 grid max-w-md grid-cols-3 gap-4">
                        {[
                          ["تلقائي", "تفعيل فوري عند الاستلام"],
                          ["أصلي", "قطع غيار الوكالات"],
                          ["متابعة", "حالة الضمان لحظة بلحظة"],
                        ].map(([v, l]) => (
                          <div
                            key={l}
                            className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center"
                          >
                            <p className="font-display text-base font-black text-gold-soft">
                              {v}
                            </p>
                            <p className="mt-1 text-[10.5px] leading-snug text-white/55">
                              {l}
                            </p>
                          </div>
                        ))}
                      </div>
                    </FadeUp>
                  </div>

                  <FadeUp delay={0.15} className="w-full">
                    <LookupForm initialNumber={initialNumber} onLookup={handleLookup} />
                  </FadeUp>
                </div>
              </section>

              {/* ================= RESULTS ================= */}
              <section className="bg-mist py-16 sm:py-20">
                {searching ? (
                  <div className="flex items-center justify-center py-16">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="size-5 animate-spin text-brand" />
                      جارٍ التحقق من الضمان…
                    </div>
                  </div>
                ) : result !== undefined ? (
                  <WarrantyResult
                    warranty={result.warranty}
                    claims={result.claims}
                  />
                ) : lookupArgs ? (
                  <div className="mx-auto max-w-md rounded-3xl border border-dashed border-ink/15 bg-white px-8 py-14 text-center shadow-soft">
                    <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand/10">
                      <ShieldQuestion className="size-8 text-brand-deep" />
                    </span>
                    <p className="font-display mt-4 text-lg font-extrabold text-ink">
                      تعذر العثور على الضمان
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      تحقق من الأرقام المدخلة، أو إذا كانت الشهادة جديدة فقد يستغرق
                      التفعيل لحظات. يمكنك أيضاً التواصل معنا مباشرة.
                    </p>
                    <a
                      href="tel:+9647736317779"
                      className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-brand px-7 py-3 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep"
                    >
                      <Phone className="size-4" />
                      اتصل بنا: 07736317779
                    </a>
                  </div>
                ) : (
                  <div className="mx-auto max-w-3xl px-4 sm:px-6">
                    <FadeUp>
                      <SectionHeading
                        eyebrow="كيف يعمل الضمان؟"
                        title="ضمان إلكتروني تلقائي لكل عملية شراء"
                        text="من لحظة استلام طلبك حتى نهاية فترة الضمان — كل شيء موثق إلكترونياً."
                      />
                    </FadeUp>
                    <div className="mt-10 grid gap-4 sm:grid-cols-3">
                      {[
                        {
                          icon: PackageCheck,
                          title: "1. عند الاستلام",
                          text: "نفعّل شهادة ضمان لكل منتج في طلبك فور اكتمال التسليم.",
                        },
                        {
                          icon: QrCode,
                          title: "2. احتفظ بالرقم",
                          text: "يصلك رقم الضمان مع الفاتورة — يمكنك البحث به في أي وقت.",
                        },
                        {
                          icon: Wrench,
                          title: "3. عند الحاجة",
                          text: "قدّم شهادتك في الفرع أو عبر هذه الصفحة لفتح مطالبة ضمان.",
                        },
                      ].map((s, i) => (
                        <FadeUp key={s.title} delay={i * 0.08}>
                          <div className="h-full rounded-3xl border border-ink/5 bg-white p-6 text-center shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold/40">
                            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-gold-grad text-white shadow-brand-gold">
                              <s.icon className="size-6" />
                            </span>
                            <h3 className="font-display mt-4 text-base font-extrabold text-ink">
                              {s.title}
                            </h3>
                            <p className="mt-2 text-[13px] leading-relaxed text-ink/55">
                              {s.text}
                            </p>
                          </div>
                        </FadeUp>
                      ))}
                    </div>

                    <FadeUp>
                      <div className="mt-10 flex flex-col items-center gap-4 rounded-3xl border border-gold/30 bg-gold/8 p-8 text-center">
                        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-gold-grad text-white shadow-brand-gold">
                          <ClipboardList className="size-5" />
                        </span>
                        <div>
                          <p className="font-display text-lg font-extrabold text-ink">
                            عندك مشكلة بالجهاز المشمول بالضمان؟
                          </p>
                          <p className="mt-1 max-w-md text-sm text-ink/55">
                            زورنا في الفرع أو تواصل معنا — سيفحص فريقنا الجهاز ويفتح
                            مطالبة ضمان رسمية.
                          </p>
                        </div>
                      </div>
                    </FadeUp>
                  </div>
                )}
              </section>
            </main>

            <Footer />
            <CartDrawer />
            <FloatingWhatsApp />
          </motion.div>
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}

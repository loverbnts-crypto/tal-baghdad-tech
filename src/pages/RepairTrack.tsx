import { api } from "@/convex/_generated/api";
import CartDrawer from "@/components/store/CartDrawer";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import Navbar from "@/components/store/Navbar";
import { CartProvider } from "@/lib/cart";
import {
  deviceTypeLabel,
  formatRepairDateTime,
  REPAIR_STATUSES,
  repairStatusMeta,
} from "@/lib/repairs-utils";
import { StorefrontProvider } from "@/lib/storefront";
import { WishlistProvider } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  SearchCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

function normalizePhone(raw: string): string {
  let p = raw.replace(/\D/g, "");
  if (p.startsWith("964")) p = `0${p.slice(3)}`;
  return p;
}

export default function RepairTrackPage() {
  return (
    <StorefrontProvider>
      <CartProvider>
        <WishlistProvider>
          <RepairTrackContent />
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}

function RepairTrackContent() {
  const [searchParams] = useSearchParams();
  const prefilled = searchParams.get("number") ?? "";

  const [number, setNumber] = useState(prefilled);
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState<{ number: string; phone: string } | null>(
    prefilled ? { number: prefilled, phone: "" } : null,
  );
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "تتبع الصيانة | تل بغداد للتقنيات الحديثة";
  }, []);

  const repair = useQuery(
    api.repairs.track,
    submitted && submitted.phone
      ? { requestNumber: submitted.number.trim(), phone: submitted.phone }
      : "skip",
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!number.trim()) {
      setError("يرجى إدخال رقم طلب الصيانة");
      return;
    }
    const normalized = normalizePhone(phone);
    if (!/^0\d{9,10}$/.test(normalized)) {
      setError("يرجى إدخال رقم هاتف صحيح (مثال: 07701234567)");
      return;
    }
    setError("");
    setSubmitted({ number: number.trim(), phone: normalized });
  };

  const statusIndex = repair
    ? REPAIR_STATUSES.findIndex((s) => s.value === repair.status)
    : -1;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="min-h-screen overflow-x-clip bg-white text-ink"
    >
      <Navbar />

      <main className="mx-auto w-full max-w-3xl px-4 py-24 sm:px-6 sm:py-28">
        {/* Header */}
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-bold text-gold-deep">
            <SearchCheck className="size-3.5" />
            خدمة تتبع الصيانة
          </span>
          <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            تتبع حالة <span className="text-brand-grad">جهازك</span>
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink/55">
            أدخل رقم طلب الصيانة ورقم الهاتف المسجل به لعرض مراحل الإصلاح مباشرة.
          </p>
        </div>

        {/* Search card */}
        <form
          onSubmit={submit}
          className="mt-10 rounded-3xl border border-ink/5 bg-white p-6 shadow-soft sm:p-8"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink/60">
                رقم طلب الصيانة *
              </label>
              <input
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="مثال: TB-RPR-1001"
                dir="ltr"
                className="h-12 w-full rounded-xl border border-ink/10 bg-mist px-4 text-end text-sm font-bold text-ink outline-none transition-all placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink/60">
                رقم الهاتف المسجل *
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07701234567"
                dir="ltr"
                inputMode="tel"
                className="h-12 w-full rounded-xl border border-ink/10 bg-mist px-4 text-end text-sm font-bold text-ink outline-none transition-all placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </div>
          {error && (
            <p className="mt-3 text-xs font-semibold text-brand">{error}</p>
          )}
          <button
            type="submit"
            className="btn-shine mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-brand py-3.5 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-[0.98]"
          >
            <SearchCheck className="size-4" />
            تتبع الآن
          </button>
        </form>

        {/* Loading */}
        {submitted && repair === undefined && (
          <div className="mt-10 flex flex-col items-center gap-3 rounded-3xl border border-ink/5 bg-white p-10 text-center shadow-soft">
            <Loader2 className="size-8 animate-spin text-brand" />
            <p className="text-sm font-semibold text-ink/60">جارٍ البحث عن الطلب…</p>
          </div>
        )}

        {/* Not found */}
        {submitted && repair === null && (
          <div className="mt-10 flex flex-col items-center gap-3 rounded-3xl border border-ink/5 bg-white p-10 text-center shadow-soft">
            <span className="flex size-16 items-center justify-center rounded-full bg-ink/5">
              <XCircle className="size-8 text-ink/40" />
            </span>
            <p className="font-display text-lg font-extrabold text-ink">لم نعثر على الطلب</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink/55">
              تأكد من رقم الطلب ورقم الهاتف، أو تواصل معنا عبر واتساب للمساعدة.
            </p>
          </div>
        )}

        {/* Result */}
        {repair && (
          <div className="mt-10 space-y-6">
            {/* Status hero card */}
            <div className="overflow-hidden rounded-3xl border border-ink/5 bg-white shadow-soft">
              <div className="bg-ink p-6 text-white sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold tracking-wide text-gold-soft">
                      رقم طلب الصيانة
                    </p>
                    <p className="font-display mt-1 text-2xl font-black tracking-wide">
                      {repair.requestNumber}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold bg-white/10 text-white ring-1 ring-white/20`}
                  >
                    <span className={`size-2 rounded-full ${repairStatusMeta(repair.status).dot}`} />
                    {repairStatusMeta(repair.status).label}
                  </span>
                </div>
                <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/70">
                  <span className="flex items-center gap-2">
                    <Smartphone className="size-4 text-gold-soft" />
                    {deviceTypeLabel(repair.device.type)} — {repair.device.brand}{" "}
                    {repair.device.model}
                  </span>
                  <span className="flex items-center gap-2">
                    <Clock className="size-4 text-gold-soft" />
                    استلمنا الجهاز: {formatRepairDateTime(repair._creationTime)}
                  </span>
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-gold-soft" />
                    {repair.device.warrantyStatus || "الضمان: غير محدد"}
                  </span>
                </div>
              </div>

              {/* Progress steps */}
              <div className="p-6 sm:p-8">
                <p className="font-display mb-5 text-sm font-extrabold text-ink">
                  مراحل الصيانة
                </p>
                <div className="grid grid-cols-5 gap-1">
                  {REPAIR_STATUSES.map((s, i) => {
                    const done = i <= statusIndex;
                    const cancelled = repair.status === "cancelled" && s.value === "cancelled";
                    return (
                      <div key={s.value} className="flex flex-col items-center gap-2">
                        <div className="flex w-full items-center">
                          <div
                            className={`h-1 flex-1 rounded-full transition-colors ${
                              i === 0 ? "opacity-0" : done ? "bg-brand-grad" : "bg-ink/10"
                            }`}
                          />
                          <span
                            className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black transition-all ${
                              done
                                ? "bg-brand-grad text-white shadow-brand"
                                : "border-2 border-ink/10 bg-white text-ink/30"
                            } ${cancelled ? "!bg-ink !text-white" : ""}`}
                          >
                            {cancelled ? "✕" : done ? <CheckCircle2 className="size-3.5" /> : i + 1}
                          </span>
                          <div
                            className={`h-1 flex-1 rounded-full transition-colors ${
                              i === REPAIR_STATUSES.length - 1
                                ? "opacity-0"
                                : done
                                  ? "bg-brand-grad"
                                  : "bg-ink/10"
                            }`}
                          />
                        </div>
                        <span
                          className={`text-center text-[9.5px] font-bold leading-tight sm:text-[10.5px] ${
                            done ? "text-brand-deep" : "text-ink/35"
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Problem + details */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-3xl border border-ink/5 bg-white p-6 shadow-soft">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <Smartphone className="size-4 text-brand-deep" />
                  المشكلة المبلغ عنها
                </p>
                <span className="inline-flex items-center rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand-deep">
                  {repair.problem.category}
                </span>
                <p className="mt-3 text-sm leading-relaxed text-ink/60">
                  {repair.problem.description}
                </p>
                {(repair.problem.accessories ?? []).length > 0 && (
                  <p className="mt-3 text-[11.5px] text-ink/45">
                    الإكسسوارات المستلمة: {(repair.problem.accessories ?? []).join("، ")}
                  </p>
                )}
              </div>
              <div className="rounded-3xl border border-ink/5 bg-white p-6 shadow-soft">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <ShieldCheck className="size-4 text-gold-deep" />
                  معلومات الجهاز
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/45">اللون</dt>
                    <dd className="font-bold text-ink">{repair.device.color || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/45">IMEI / سيريل</dt>
                    <dd className="font-bold text-ink" dir="ltr">
                      {repair.device.imei || repair.device.serial || "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/45">تاريخ الشراء</dt>
                    <dd className="font-bold text-ink">{repair.device.purchaseDate || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/45">الفني المسؤول</dt>
                    <dd className="font-bold text-ink">{repair.technicianName || "لم يُحدد بعد"}</dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Timeline */}
            <div className="rounded-3xl border border-ink/5 bg-white p-6 shadow-soft sm:p-8">
              <p className="font-display mb-5 text-sm font-extrabold text-ink">
                سجل التحديثات
              </p>
              {(repair.statusHistory ?? []).length === 0 ? (
                <p className="text-sm text-ink/45">لا توجد تحديثات بعد.</p>
              ) : (
                <ol className="space-y-0">
                  {[...(repair.statusHistory ?? [])].reverse().map((e, i, arr) => (
                    <li key={e.at + e.status} className="relative flex gap-4 pb-6 last:pb-0">
                      {i < arr.length - 1 && (
                        <span className="absolute right-[11px] top-7 bottom-0 w-0.5 bg-gradient-to-b from-brand/30 to-transparent" />
                      )}
                      <span
                        className={`mt-1 flex size-6 shrink-0 items-center justify-center rounded-full ring-4 ${
                          i === 0
                            ? "bg-brand-grad text-white ring-brand/15"
                            : "bg-gold/20 text-gold-deep ring-gold/10"
                        }`}
                      >
                        {i === 0 ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-extrabold text-ink">
                            {repairStatusMeta(e.status).label}
                          </p>
                          <p className="text-[11px] text-ink/40">
                            {formatRepairDateTime(e.at)}
                          </p>
                        </div>
                        {e.note && (
                          <p className="mt-1 text-[13px] leading-relaxed text-ink/60">{e.note}</p>
                        )}
                        {e.byName && (
                          <p className="mt-0.5 text-[11px] text-ink/40">بواسطة: {e.byName}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Contact card */}
            <div className="flex flex-col items-center gap-4 rounded-3xl border border-gold/30 bg-gold/8 p-7 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-gold-grad text-white shadow-brand-gold">
                <Sparkles className="size-5" />
              </span>
              <div>
                <p className="font-display text-lg font-extrabold text-ink">
                  لديك استفسار عن طلبك؟
                </p>
                <p className="mt-1 text-sm text-ink/55">
                  راسلنا على واتساب وسنجيبك فوراً.
                </p>
              </div>
              <a
                href={`https://wa.me/9647736317779?text=${encodeURIComponent(
                  `مرحباً تل بغداد 👋 أستفسر عن طلب الصيانة رقم ${repair.requestNumber}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-7 py-3 text-sm font-bold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:brightness-110 active:scale-95"
              >
                راسلنا على واتساب
              </a>
            </div>
          </div>
        )}

        {/* Hint accordion */}
        <details className="mt-8 rounded-2xl border border-ink/5 bg-white shadow-soft">
          <summary className="flex cursor-pointer items-center justify-between px-5 py-4 text-sm font-bold text-ink">
            أين أجد رقم طلب الصيانة؟
            <ChevronDown className="size-4 text-brand" />
          </summary>
          <p className="border-t border-dashed border-ink/10 px-5 py-4 text-sm leading-relaxed text-ink/55">
            تحصل على رقم الطلب (مثل <span dir="ltr" className="font-bold">TB-RPR-1001</span>)
            مباشرة بعد إرسال نموذج الصيانة، ويمكنك أيضاً العثور عليه على إيصال
            الاستلام الذي يصدره الفرع عند تسليم الجهاز.
          </p>
        </details>
      </main>

      <Footer />
      <CartDrawer />
      <FloatingWhatsApp />
    </motion.div>
  );
}

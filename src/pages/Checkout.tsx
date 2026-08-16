import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { DeliveryMethod, PaymentMethod } from "@/convex/schema";
import { CartProvider, useCart } from "@/lib/cart";
import { formatIQD } from "@/lib/orders-utils";
import { DELIVERY_OPTIONS, GOVERNORATES, PAYMENT_METHODS } from "@/lib/orders-utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  BadgeX,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  TicketPercent,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Form                                                               */
/* ------------------------------------------------------------------ */

interface CustomerForm {
  name: string;
  phone: string;
  altPhone: string;
  governorate: string;
  city: string;
  address: string;
  landmark: string;
  notes: string;
}

const EMPTY_FORM: CustomerForm = {
  name: "",
  phone: "",
  altPhone: "",
  governorate: "",
  city: "",
  address: "",
  landmark: "",
  notes: "",
};

function normalizePhone(raw: string): string {
  let p = raw.replace(/[^\d]/g, "");
  if (p.startsWith("964")) p = `0${p.slice(3)}`;
  return p;
}

function SectionCard({
  step,
  title,
  icon,
  children,
}: {
  step: string;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-ink/5 bg-white p-6 shadow-soft sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="bg-brand-gold-grad flex size-9 shrink-0 items-center justify-center rounded-xl font-display text-sm font-black text-white shadow-brand-gold ring-1 ring-gold/40">
          {step}
        </span>
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand-deep">
          {icon}
        </span>
        <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function CheckoutInner() {
  const {
    items,
    updateQty,
    removeFromCart,
    subtotal,
    savings,
  } = useCart();
  const navigate = useNavigate();

  const [form, setForm] = useState<CustomerForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerForm, string>>>({});
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("karbala");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [placing, setPlacing] = useState(false);
  const [couponInput, setCouponInput] = useState("");

  const settings = useQuery(api.orders.getShippingSettings);
  const createOrder = useMutation(api.orders.createOrder);

  const shippingFee =
    deliveryMethod === "karbala"
      ? (settings?.karbalaFee ?? 3000)
      : (settings?.otherFee ?? 7000);

  // Reactive coupon validation — runs server-side against the real cart.
  // The same engine is re-run inside createOrder, so what the customer sees
  // is exactly what gets applied (and every rule is enforced server-side).
  const couponCode = couponInput.trim().toUpperCase();
  const couponCheck = useQuery(api.coupons.validate, {
    code: couponCode.length >= 3 ? couponCode : "",
    items: items.map((i) => ({
      productId: i.product.id as Id<"products">,
      quantity: i.qty,
    })),
    phone: form.phone ? normalizePhone(form.phone) : undefined,
    deliveryMethod,
  });

  const couponDiscount = couponCheck?.valid ? (couponCheck.discount ?? 0) : 0;
  const freeShipping = couponCheck?.valid ? (couponCheck.freeShipping ?? false) : false;
  const shippingCost = freeShipping ? 0 : shippingFee;
  const total = subtotal - savings - couponDiscount + shippingCost;

  const set = (key: keyof CustomerForm, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof CustomerForm, string>> = {};
    if (form.name.trim().length < 3) next.name = "يرجى إدخال الاسم الكامل";
    if (!/^0\d{9,10}$/.test(normalizePhone(form.phone)))
      next.phone = "رقم غير صحيح — مثال: 07701234567";
    if (!form.governorate) next.governorate = "يرجى اختيار المحافظة";
    if (!form.city.trim()) next.city = "يرجى إدخال المدينة أو القضاء";
    if (!form.address.trim()) next.address = "يرجى إدخال العنوان الكامل";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (items.length === 0) {
      toast.error("سلتك فارغة");
      return;
    }
    if (!validate()) {
      toast.error("يرجى استكمال البيانات المطلوبة", {
        description: "تحقق من الحقول المحددة بالأحمر",
      });
      return;
    }

    setPlacing(true);
    try {
      const order = await createOrder({
        customer: {
          name: form.name.trim(),
          phone: normalizePhone(form.phone),
          altPhone: form.altPhone.trim() || undefined,
          governorate: form.governorate,
          city: form.city.trim(),
          address: form.address.trim(),
          landmark: form.landmark.trim() || undefined,
          notes: form.notes.trim() || undefined,
        },
        items: items.map((i) => ({
          productId: i.product.id as Id<"products">,
          quantity: i.qty,
        })),
        paymentMethod,
        deliveryMethod,
        couponCode: couponCheck?.valid ? couponCheck.code : undefined,
      });
      if (!order) throw new Error("تعذر إنشاء الطلب");
      // Remember the phone used at checkout — it is the ownership proof the
      // order lookup requires server-side (the number alone never reveals an
      // order). Kept in sessionStorage so it never survives a tab close.
      sessionStorage.setItem("tb_last_order_phone", order.customer.phone);
      navigate(`/order-success/${order.orderNumber}`, { replace: true });
    } catch (error) {
      const data = (error as { data?: unknown } | null)?.data;
      const message =
        typeof data === "string" && data.length > 0
          ? data
          : error instanceof Error && error.message
            ? error.message
            : "تعذر إتمام الطلب، حاول مرة أخرى";
      toast.error(message);
    } finally {
      setPlacing(false);
    }
  };

  /* ---------------- empty cart ---------------- */
  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center gap-5 px-4 text-center">
        <span className="flex size-24 items-center justify-center rounded-full bg-brand/10">
          <ShoppingCart className="size-11 text-brand-deep" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            سلتك فارغة
          </h1>
          <p className="mt-2 text-sm text-ink/55">
            أضف بعض المنتجات من المتجر ثم عد لإتمام الطلب.
          </p>
        </div>
        <Button
          onClick={() => navigate("/")}
          className="btn-shine gap-2 rounded-full bg-brand px-8 text-sm font-bold text-white shadow-brand hover:bg-brand-deep"
        >
          <ShoppingBag className="size-4" />
          تصفح المنتجات
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="group inline-flex items-center gap-2 text-sm font-bold text-ink/60 transition-colors hover:text-brand-deep"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
          العودة إلى المتجر
        </button>
        <div className="flex items-center gap-2">
          <img
            src="/logo.png"
            alt="تل بغداد"
            className="size-9 rounded-full object-contain ring-1 ring-gold/40"
          />
          <div>
            <h1 className="font-display text-xl font-extrabold tracking-tight text-ink">
              إتمام الطلب
            </h1>
            <p className="text-xs text-ink/50">خطوة واحدة وتصلك منتجاتك</p>
          </div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* ---------------- form column ---------------- */}
        <div className="flex flex-col gap-6 lg:col-span-3">
          {/* Customer info */}
          <SectionCard step="1" title="بيانات العميل" icon={<User className="size-4.5" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="c-name" className="mb-1.5 block text-xs font-bold text-ink/70">
                  الاسم الكامل *
                </Label>
                <Input
                  id="c-name"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="مثال: أحمد محمد الجبوري"
                  className={errors.name ? "border-brand/60 ring-2 ring-brand/15" : ""}
                />
                {errors.name && (
                  <p className="mt-1 text-[11px] font-semibold text-brand">{errors.name}</p>
                )}
              </div>
              <div>
                <Label htmlFor="c-phone" className="mb-1.5 block text-xs font-bold text-ink/70">
                  رقم الهاتف *
                </Label>
                <Input
                  id="c-phone"
                  dir="ltr"
                  inputMode="tel"
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  placeholder="07701234567"
                  className={`text-end ${errors.phone ? "border-brand/60 ring-2 ring-brand/15" : ""}`}
                />
                {errors.phone && (
                  <p className="mt-1 text-[11px] font-semibold text-brand">{errors.phone}</p>
                )}
              </div>
              <div>
                <Label htmlFor="c-alt" className="mb-1.5 block text-xs font-bold text-ink/70">
                  هاتف بديل <span className="font-normal text-ink/40">(اختياري)</span>
                </Label>
                <Input
                  id="c-alt"
                  dir="ltr"
                  inputMode="tel"
                  value={form.altPhone}
                  onChange={(e) => set("altPhone", e.target.value)}
                  placeholder="07709876543"
                  className="text-end"
                />
              </div>
              <div>
                <Label htmlFor="c-gov" className="mb-1.5 block text-xs font-bold text-ink/70">
                  المحافظة *
                </Label>
                <select
                  id="c-gov"
                  value={form.governorate}
                  onChange={(e) => set("governorate", e.target.value)}
                  className={`flex h-10 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm text-ink shadow-soft outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15 ${
                    errors.governorate ? "border-brand/60 ring-2 ring-brand/15" : ""
                  }`}
                >
                  <option value="">اختر المحافظة…</option>
                  {GOVERNORATES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                {errors.governorate && (
                  <p className="mt-1 text-[11px] font-semibold text-brand">{errors.governorate}</p>
                )}
              </div>
              <div>
                <Label htmlFor="c-city" className="mb-1.5 block text-xs font-bold text-ink/70">
                  المدينة / القضاء *
                </Label>
                <Input
                  id="c-city"
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                  placeholder="مثال: كربلاء المقدسة — مركز المدينة"
                  className={errors.city ? "border-brand/60 ring-2 ring-brand/15" : ""}
                />
                {errors.city && (
                  <p className="mt-1 text-[11px] font-semibold text-brand">{errors.city}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="c-address" className="mb-1.5 block text-xs font-bold text-ink/70">
                  العنوان الكامل *
                </Label>
                <Textarea
                  id="c-address"
                  rows={2}
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  placeholder="الحي، الشارع، رقم الدار…"
                  className={errors.address ? "border-brand/60 ring-2 ring-brand/15" : ""}
                />
                {errors.address && (
                  <p className="mt-1 text-[11px] font-semibold text-brand">{errors.address}</p>
                )}
              </div>
              <div>
                <Label htmlFor="c-landmark" className="mb-1.5 block text-xs font-bold text-ink/70">
                  أقرب معلم <span className="font-normal text-ink/40">(اختياري)</span>
                </Label>
                <Input
                  id="c-landmark"
                  value={form.landmark}
                  onChange={(e) => set("landmark", e.target.value)}
                  placeholder="مثال: قرب فلكة التربية"
                />
              </div>
              <div>
                <Label htmlFor="c-notes" className="mb-1.5 block text-xs font-bold text-ink/70">
                  ملاحظات <span className="font-normal text-ink/40">(اختياري)</span>
                </Label>
                <Input
                  id="c-notes"
                  value={form.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  placeholder="أي تفاصيل إضافية لطلبك"
                />
              </div>
            </div>
          </SectionCard>

          {/* Delivery */}
          <SectionCard step="2" title="طريقة التوصيل" icon={<Truck className="size-4.5" />}>
            <div className="grid gap-3 sm:grid-cols-2">
              {DELIVERY_OPTIONS.map((opt) => {
                const selected = deliveryMethod === opt.value;
                const fee = opt.value === "karbala" ? settings?.karbalaFee ?? 3000 : settings?.otherFee ?? 7000;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDeliveryMethod(opt.value as DeliveryMethod)}
                    className={`relative flex flex-col gap-1 rounded-2xl border-2 p-4 text-start transition-all duration-200 ${
                      selected
                        ? "border-brand bg-brand/5 shadow-brand"
                        : "border-ink/10 bg-white hover:border-brand/30"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-display text-sm font-extrabold text-ink">
                        <MapPin className={`size-4 ${selected ? "text-brand" : "text-ink/40"}`} />
                        {opt.label}
                      </span>
                      <span
                        className={`flex size-5 items-center justify-center rounded-full border-2 ${
                          selected ? "border-brand bg-brand text-white" : "border-ink/20"
                        }`}
                      >
                        {selected && <CheckCircle2 className="size-3.5" />}
                      </span>
                    </span>
                    <span className="text-xs text-ink/55">{opt.eta}</span>
                    <span className={`mt-1 text-sm font-black ${selected ? "text-brand" : "text-ink/70"}`}>
                      {fee > 0 ? formatIQD(fee) : "مجاناً"}
                    </span>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          {/* Payment */}
          <SectionCard step="3" title="طريقة الدفع" icon={<Banknote className="size-4.5" />}>
            <div className="grid gap-3 sm:grid-cols-2">
              {PAYMENT_METHODS.map((pay) => {
                const enabled = pay.value === "cod";
                const selected = paymentMethod === pay.value;
                return (
                  <button
                    key={pay.value}
                    type="button"
                    disabled={!enabled}
                    onClick={() => enabled && setPaymentMethod(pay.value as PaymentMethod)}
                    className={`relative flex flex-col gap-1 rounded-2xl border-2 p-4 text-start transition-all duration-200 ${
                      selected
                        ? "border-brand bg-brand/5 shadow-brand"
                        : enabled
                          ? "border-ink/10 bg-white hover:border-brand/30"
                          : "cursor-not-allowed border-ink/5 bg-mist/60 opacity-60"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-display text-sm font-extrabold text-ink">
                        <CreditCard className={`size-4 ${selected ? "text-brand" : "text-ink/40"}`} />
                        {pay.label}
                      </span>
                      <span
                        className={`flex size-5 items-center justify-center rounded-full border-2 ${
                          selected ? "border-brand bg-brand text-white" : "border-ink/20"
                        }`}
                      >
                        {selected && <CheckCircle2 className="size-3.5" />}
                      </span>
                    </span>
                    <span className="text-xs text-ink/55">{pay.hint}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-600/8 px-4 py-3 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
              <ShieldCheck className="size-4 shrink-0" />
              الدفع عند الاستلام متاح الآن — باقي طرق الدفع قيد التفعيل قريباً.
            </p>
          </SectionCard>
        </div>

        {/* ---------------- review column ---------------- */}
        <aside className="lg:col-span-2">
          <div className="lg:sticky lg:top-6">
            <div className="overflow-hidden rounded-3xl border border-ink/5 bg-white shadow-lift">
              {/* Items */}
              <div className="border-b border-ink/5 p-5">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-ink">
                  <ShoppingBag className="size-4.5 text-brand-deep" />
                  مراجعة الطلب
                  <span className="mr-auto rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-bold text-brand-deep">
                    {items.length} منتج
                  </span>
                </h3>
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pl-1">
                  {items.map((item) => (
                    <div key={item.product.id} className="flex gap-3 rounded-2xl bg-mist p-2.5">
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="size-16 shrink-0 rounded-xl object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <p className="truncate text-sm font-bold text-ink">{item.product.name}</p>
                        <p className="mt-0.5 text-xs text-brand-deep">
                          {formatIQD(item.product.price)}{" "}
                          {item.product.oldPrice && item.product.oldPrice > item.product.price && (
                            <span className="text-[11px] text-ink/35 line-through">
                              {formatIQD(item.product.oldPrice)}
                            </span>
                          )}
                        </p>
                        <div className="mt-auto flex items-center justify-between pt-1.5">
                          <div className="flex items-center rounded-full border border-ink/10 bg-white">
                            <button
                              type="button"
                              onClick={() => updateQty(item.product.id, item.qty - 1)}
                              aria-label="إنقاص"
                              className="flex size-6 items-center justify-center rounded-full text-ink/60 hover:text-brand-deep"
                            >
                              <Minus className="size-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold text-ink">{item.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.product.id, item.qty + 1)}
                              aria-label="زيادة"
                              className="flex size-6 items-center justify-center rounded-full text-ink/60 hover:text-brand-deep"
                            >
                              <Plus className="size-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product.id)}
                            aria-label="حذف"
                            className="text-ink/30 transition-colors hover:text-brand"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Coupon */}
              <div className="border-b border-ink/5 p-5">
                <label className="mb-2 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <TicketPercent className="size-4 text-brand-deep" />
                  كوبون الخصم
                  <span className="mr-auto text-[11px] font-normal text-ink/40">
                    (اختياري)
                  </span>
                </label>
                <div className="relative">
                  <Input
                    dir="ltr"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="أدخل رمز الكوبون"
                    className="text-center font-mono text-sm font-bold uppercase tracking-[0.2em]"
                  />
                  {couponInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCouponInput("")}
                      aria-label="مسح الرمز"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink/35 transition-colors hover:bg-ink/5 hover:text-ink/70"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                {couponCode.length >= 3 && couponCheck === undefined && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink/50">
                    <Loader2 className="size-3 animate-spin" />
                    جارٍ التحقق من الكوبون…
                  </p>
                )}

                {couponCheck?.valid ? (
                  <div className="mt-2.5 flex items-start gap-2 rounded-2xl bg-emerald-600/8 px-3.5 py-2.5 ring-1 ring-emerald-600/20">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-extrabold text-emerald-700">
                        تم تطبيق الكوبون {couponCheck.code} 🎉
                      </p>
                      <p className="mt-0.5 text-emerald-700/80">
                        {couponCheck.freeShipping
                          ? "شحن مجاني على هذا الطلب"
                          : `خصم ${formatIQD(couponCheck.discount ?? 0)} من الإجمالي`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCouponInput("")}
                      aria-label="إزالة الكوبون"
                      className="rounded-full p-1 text-emerald-600/50 transition-colors hover:bg-emerald-600/10 hover:text-emerald-700"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : couponCheck && !couponCheck.valid && couponCode.length >= 3 ? (
                  <div className="mt-2.5 flex items-start gap-2 rounded-2xl bg-brand/6 px-3.5 py-2.5 ring-1 ring-brand/15">
                    <BadgeX className="mt-0.5 size-4 shrink-0 text-brand" />
                    <p className="text-xs font-bold text-brand">{couponCheck.message}</p>
                  </div>
                ) : null}
              </div>

              {/* Totals */}
              <div className="space-y-2 p-5 text-sm">
                <div className="flex justify-between text-ink/60">
                  <span>المجموع الفرعي</span>
                  <span className="font-bold text-ink">{formatIQD(subtotal)}</span>
                </div>
                {savings > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>الخصم</span>
                    <span className="font-bold">- {formatIQD(savings)}</span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>
                      كوبون الخصم
                      {couponCheck?.valid && (
                        <span className="mr-1 rounded-full bg-emerald-600/10 px-1.5 py-0.5 text-[10px] font-black">
                          {couponCheck.code}
                        </span>
                      )}
                    </span>
                    <span className="font-bold">- {formatIQD(couponDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-ink/60">
                  <span>
                    رسوم التوصيل ({deliveryLabel(deliveryMethod)})
                  </span>
                  {freeShipping ? (
                    <span className="flex items-center gap-1 font-bold text-emerald-600">
                      <CheckCircle2 className="size-3.5" />
                      مجاناً
                    </span>
                  ) : (
                    <span className="font-bold text-ink">{formatIQD(shippingFee)}</span>
                  )}
                </div>
                <div className="flex justify-between text-xs text-ink/45">
                  <span>الوقت التقديري</span>
                  <span>{deliveryEta(deliveryMethod)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-ink/10 pt-3">
                  <span className="font-display text-base font-extrabold text-ink">الإجمالي</span>
                  <span className="font-display text-2xl font-black tracking-tight text-brand">
                    {formatIQD(total)}
                  </span>
                </div>
              </div>

              {/* Submit */}
              <div className="border-t border-ink/5 bg-mist/50 p-5">
                <Button
                  onClick={handleSubmit}
                  disabled={placing}
                  className="btn-shine flex w-full items-center justify-center gap-2 rounded-full bg-brand py-4 text-base font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.98]"
                >
                  {placing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      جارٍ إرسال الطلب…
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      تأكيد الطلب
                    </>
                  )}
                </Button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink/45">
                  <ShieldCheck className="size-3.5 text-emerald-600" />
                  بياناتك محمية ويتم تأكيد الطلب من قبل فريقنا هاتفياً.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function deliveryLabel(value: string): string {
  return DELIVERY_OPTIONS.find((d) => d.value === value)?.label ?? value;
}

function deliveryEta(value: string): string {
  return DELIVERY_OPTIONS.find((d) => d.value === value)?.eta ?? "";
}

export default function Checkout() {
  return (
    <CartProvider>
      <div dir="rtl" className="min-h-screen bg-mist pb-10 text-ink">
        <CheckoutInner />
      </div>
    </CartProvider>
  );
}

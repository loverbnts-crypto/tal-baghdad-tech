import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import {
  formatIQD,
  ORDER_STATUS_LABELS,
  PAYMENT_LABELS,
  waCustomerLink,
} from "@/lib/orders-utils";
import { useQuery } from "convex/react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  PackageCheck,
  Phone,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { Link, useParams } from "react-router";

export default function OrderSuccess() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  // The phone used at checkout (kept in sessionStorage by the checkout page)
  // is the ownership proof the server requires — the number alone is never
  // enough to read an order.
  const order = useQuery(
    api.orders.getOrderByNumber,
    orderNumber
      ? { orderNumber, phone: sessionStorage.getItem("tb_last_order_phone") ?? "" }
      : "skip",
  );

  return (
    <div dir="rtl" className="min-h-screen bg-mist pb-20 text-ink">
      {/* Header */}
      <header className="border-b border-ink/5 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            to="/"
            className="group inline-flex items-center gap-2 text-sm font-bold text-ink/60 transition-colors hover:text-brand-deep"
          >
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
            العودة إلى المتجر
          </Link>
          <div className="flex items-center gap-2">
            <img
              src="/logo.png"
              alt="تل بغداد"
              className="size-9 rounded-full object-contain ring-1 ring-gold/40"
            />
            <span className="font-display text-base font-extrabold text-ink">تل بغداد</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pt-12 sm:px-6">
        {order === undefined ? (
          <div className="flex flex-col items-center justify-center gap-4 py-32">
            <Loader2 className="size-7 animate-spin text-brand" />
            <p className="text-sm text-ink/55">جارٍ تحميل تفاصيل طلبك…</p>
          </div>
        ) : order === null ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-ink/5 bg-white px-6 py-24 text-center shadow-soft">
            <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
              <PackageCheck className="size-8 text-brand-deep" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-ink">الطلب غير موجود</h1>
              <p className="mt-1 text-sm text-ink/55">
                لم نتمكن من العثور على هذا الطلب. تأكد من رقم الطلب أو تواصل معنا.
              </p>
            </div>
            <Button
              asChild
              className="rounded-full bg-brand text-sm font-bold text-white shadow-brand hover:bg-brand-deep"
            >
              <Link to="/">تصفح المنتجات</Link>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Success hero */}
            <div className="relative overflow-hidden rounded-3xl bg-brand-grad p-8 text-center text-white shadow-brand sm:p-10">
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute -top-20 right-1/4 h-56 w-56 rounded-full bg-gold/25 blur-3xl" />
                <div className="absolute bottom-0 left-1/5 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
              </div>
              <div className="relative">
                <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-white/15 ring-2 ring-gold/60 backdrop-blur">
                  <CheckCircle2 className="size-11 text-gold-soft" />
                </span>
                <h1 className="font-display mt-5 text-3xl font-black tracking-tight sm:text-4xl">
                  شكراً لك! تم استلام طلبك
                </h1>
                <p className="mx-auto mt-2 max-w-md text-sm text-white/80">
                  سنتصل بك هاتفياً لتأكيد الطلب وتفاصيل التوصيل. احتفظ برقم الطلب
                  للمتابعة.
                </p>
                <div className="mx-auto mt-6 inline-flex items-center gap-3 rounded-2xl border border-dashed border-white/40 bg-white/10 px-6 py-3 backdrop-blur">
                  <span className="text-xs font-semibold text-white/70">رقم الطلب</span>
                  <span className="font-display text-xl font-black tracking-wide text-gold-soft">
                    {order.orderNumber}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                  <span className="rounded-full bg-white/15 px-3 py-1.5 ring-1 ring-white/20">
                    الحالة: {ORDER_STATUS_LABELS[order.status]}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 ring-1 ring-white/20">
                    <Truck className="size-3.5" />
                    {order.estimatedDelivery}
                  </span>
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="overflow-hidden rounded-3xl border border-ink/5 bg-white shadow-soft">
              <div className="border-b border-ink/5 p-5">
                <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-ink">
                  <ShoppingBag className="size-4.5 text-brand-deep" />
                  ملخص الطلب
                </h2>
              </div>
              <div className="divide-y divide-ink/5">
                {order.items.map((item) => (
                  <div key={item.productId} className="flex items-center gap-3 px-5 py-3.5">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.nameAr}
                        className="size-14 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-brand/10">
                        <PackageCheck className="size-6 text-brand-deep" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{item.nameAr}</p>
                      <p className="mt-0.5 text-xs text-ink/50">
                        {formatIQD(item.price)} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-ink">
                      {formatIQD(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-ink/5 p-5 text-sm">
                <div className="flex justify-between text-ink/60">
                  <span>المجموع الفرعي</span>
                  <span className="font-bold text-ink">{formatIQD(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>الخصم</span>
                    <span className="font-bold">- {formatIQD(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-ink/60">
                  <span>رسوم التوصيل</span>
                  <span className="font-bold text-ink">{formatIQD(order.shippingFee)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-ink/10 pt-3">
                  <span className="font-display text-base font-extrabold text-ink">الإجمالي</span>
                  <span className="font-display text-2xl font-black tracking-tight text-brand">
                    {formatIQD(order.total)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-ink/50">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5 text-gold-deep" />
                    {order.estimatedDelivery}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5 text-brand-deep" />
                    الدفع: {PAYMENT_LABELS[order.paymentMethod]}
                  </span>
                </div>
              </div>
            </div>

            {/* Support */}
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-ink/5 bg-white p-6 text-center shadow-soft sm:flex-row sm:justify-between sm:text-start">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#25d366]/10 text-[#25d366]">
                  <MessageCircle className="size-5" />
                </span>
                <div>
                  <p className="font-display text-sm font-extrabold text-ink">تحتاج مساعدة بطلبك؟</p>
                  <p className="text-xs text-ink/55">فريقنا جاهز للرد على استفساراتك</p>
                </div>
              </div>
              <a
                href={waCustomerLink(
                  order.customer.phone,
                  `مرحباً تل بغداد 👋، لدي استفسار بخصوص طلبي رقم ${order.orderNumber}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-shine inline-flex items-center gap-2 rounded-full bg-[#25d366] px-6 py-2.5 text-sm font-bold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:brightness-105 active:scale-95"
              >
                <MessageCircle className="size-4" />
                تواصل عبر واتساب
              </a>
            </div>

            <div className="text-center">
              <Button
                asChild
                variant="outline"
                className="rounded-full border-brand/30 text-brand hover:bg-brand hover:text-white"
              >
                <Link to="/">متابعة التسوق</Link>
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

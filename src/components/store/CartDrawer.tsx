import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCart } from "@/lib/cart";
import { CONTACT, formatIQD, waLink } from "@/lib/store-data";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router";

export default function CartDrawer() {
  const {
    items,
    isOpen,
    closeCart,
    updateQty,
    removeFromCart,
    subtotal,
    savings,
    count,
  } = useCart();
  const navigate = useNavigate();

  const goToCheckout = () => {
    closeCart();
    navigate("/checkout");
  };

  return (
    <Sheet open={isOpen} onOpenChange={closeCart}>
      <SheetContent side="left" className="flex w-full max-w-md flex-col border-none bg-white p-0">
        <SheetHeader className="border-b border-ink/5 p-5">
          <div className="flex items-center justify-between">
            <SheetTitle className="font-display flex items-center gap-2 text-lg font-extrabold text-ink">
              <ShoppingCart className="size-5 text-brand-deep" />
              سلة المشتريات
            </SheetTitle>
            <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand-deep">
              {count} منتج
            </span>
          </div>
          <SheetDescription className="sr-only">
            سلة المشتريات الخاصة بك في متجر تل بغداد
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-brand/10">
              <ShoppingCart className="size-9 text-brand-deep" />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold text-ink">سلتك فارغة</p>
              <p className="mt-1 text-sm text-ink/50">أضف بعض المنتجات الرائعة للبدء!</p>
            </div>
            <Button
              onClick={closeCart}
              className="btn-shine mt-2 rounded-full bg-brand text-sm font-bold text-white shadow-brand hover:bg-brand-deep"
            >
              تصفح المنتجات
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {items.map((item) => (
                <motion.div
                  key={item.product.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex gap-3 rounded-2xl border border-ink/5 bg-mist p-3"
                >
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="size-20 shrink-0 rounded-xl object-cover"
                  />
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-sm font-bold leading-snug text-ink">
                        {item.product.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        aria-label="حذف المنتج"
                        className="text-ink/30 transition-colors hover:text-red-500"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <p className="text-xs font-bold text-brand-deep">{formatIQD(item.product.price)}</p>
                      {item.product.oldPrice && item.product.oldPrice > item.product.price && (
                        <p className="text-[11px] text-ink/35 line-through">
                          {formatIQD(item.product.oldPrice)}
                        </p>
                      )}
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-full border border-ink/10 bg-white">
                        <button
                          type="button"
                          onClick={() => updateQty(item.product.id, item.qty - 1)}
                          aria-label="إنقاص الكمية"
                          className="flex size-7 items-center justify-center rounded-full text-ink/60 hover:text-brand-deep"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-bold text-ink">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.product.id, item.qty + 1)}
                          aria-label="زيادة الكمية"
                          className="flex size-7 items-center justify-center rounded-full text-ink/60 hover:text-brand-deep"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-extrabold text-ink">
                        {formatIQD(item.product.price * item.qty)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Summary */}
            <div className="border-t border-ink/5 p-5">
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink/60">المجموع الفرعي</span>
                  <span className="font-bold text-ink">{formatIQD(subtotal)}</span>
                </div>
                {savings > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-ink/60">الخصم</span>
                    <span className="font-bold text-emerald-600">- {formatIQD(savings)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-ink/60">رسوم التوصيل</span>
                  <span className="text-xs text-ink/45">تُحتسب حسب المحافظة</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-dashed border-ink/10 pt-3">
                  <span className="text-base font-extrabold text-ink">الإجمالي التقريبي</span>
                  <span className="font-display text-xl font-black text-brand-deep">
                    {formatIQD(subtotal)}
                  </span>
                </div>
              </div>

              <Button
                onClick={goToCheckout}
                className="btn-shine mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-brand py-4 text-base font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.98]"
              >
                إتمام الطلب
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1 text-center text-[11px] text-ink/45">
                أو تواصل معنا للمساعدة:
                <a
                  href={waLink("مرحباً تل بغداد 👋 أرغب بالمساعدة في طلبي")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#25d366] transition-colors hover:text-emerald-700"
                >
                  واتساب
                </a>
                · <span dir="ltr">{CONTACT.phoneDisplay}</span>
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

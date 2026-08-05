import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "convex/react";
import { Loader2, MapPin, Save, ShieldCheck, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

export default function AdminSettings() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "super_admin";
  const data = useQuery(api.admin.listUsers);

  // ---- shipping settings -------------------------------------------
  const shipping = useQuery(api.orders.getShippingSettings);
  const updateShipping = useMutation(api.orders.updateShippingSettings);
  const [karbalaFee, setKarbalaFee] = useState("3000");
  const [otherFee, setOtherFee] = useState("7000");
  const [shippingPending, setShippingPending] = useState(false);

  useEffect(() => {
    if (shipping) {
      setKarbalaFee(String(shipping.karbalaFee));
      setOtherFee(String(shipping.otherFee));
    }
  }, [shipping]);

  const handleSaveShipping = async () => {
    const k = Number(karbalaFee);
    const o = Number(otherFee);
    if (!Number.isFinite(k) || k < 0 || !Number.isFinite(o) || o < 0) {
      toast.error("أدخل مبلغاً صحيحاً بالدينار العراقي");
      return;
    }
    setShippingPending(true);
    try {
      await updateShipping({
        karbalaFee: Math.round(k),
        otherFee: Math.round(o),
      });
      toast.success("تم حفظ إعدادات الشحن والتوصيل");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setShippingPending(false);
    }
  };

  if (!data) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-brand" />
          جارٍ تحميل الإعدادات…
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <ShieldCheck className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              الإعدادات
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              إعدادات المتجر — إدارة فريق العمل والصلاحيات من صفحة «فريق العمل»
            </p>
          </div>
        </div>
        {isSuperAdmin && (
          <Badge
            variant="outline"
            className={
              data.bootstrapDisabled
                ? "w-fit rounded-full border-ink/10 bg-mist text-[11px] font-bold text-muted-foreground"
                : "w-fit rounded-full border-gold/40 bg-gold/10 text-[11px] font-bold text-gold-deep"
            }
          >
            {data.bootstrapDisabled
              ? "التمكين التلقائي لأول مدير: معطّل نهائيًا"
              : "التمكين التلقائي لأول مدير: مفعّل"}
          </Badge>
        )}
      </div>

      {/* ---- Shipping settings ---- */}
      <Card className="rounded-3xl border-ink/5 bg-white shadow-soft">
        <CardContent className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-gold-deep ring-1 ring-gold/30">
              <Truck className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-ink">
                إعدادات الشحن والتوصيل
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                رسوم التوصيل التي تظهر في صفحة إتمام الطلب للعملاء
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink/70">
                <MapPin className="size-3.5 text-brand-deep" />
                التوصيل داخل كربلاء (24 ساعة)
              </span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={karbalaFee}
                onChange={(e) => setKarbalaFee(e.target.value)}
                className="h-11 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink shadow-soft outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
              />
              <span className="mt-1 block text-[11px] text-muted-foreground">
                بالدينار العراقي — اكتب 0 لشحن مجاني
              </span>
            </label>
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink/70">
                <Truck className="size-3.5 text-gold-deep" />
                بقية المحافظات (2-5 أيام عمل)
              </span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={otherFee}
                onChange={(e) => setOtherFee(e.target.value)}
                className="h-11 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink shadow-soft outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
              />
              <span className="mt-1 block text-[11px] text-muted-foreground">
                بالدينار العراقي — يظهر فوراً للعملاء في صفحة الدفع
              </span>
            </label>
          </div>

          <div className="mt-5 flex justify-end">
            <Button
              type="button"
              onClick={handleSaveShipping}
              disabled={shippingPending}
              className="gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-brand hover:bg-brand-deep"
            >
              {shippingPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              حفظ الإعدادات
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import {
  formatIQD,
  formatOrderDate,
  ORDER_STATUS_LABELS,
} from "@/lib/orders-utils";
import { ROLE_LABELS } from "@/convex/roles";
import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import {
  CalendarDays,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

function errorMessage(error: unknown): string {
  if (error instanceof ConvexError) return String(error.data);
  if (error instanceof Error) return error.message;
  return "حدث خطأ غير متوقع، حاول مرة أخرى";
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const orders = useQuery(api.orders.myOrders);
  const changePassword = useAction(api.authPassword.changePassword);

  const [pwOpen, setPwOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const submitPassword = async () => {
    if (next.length < 8) {
      toast.error("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    if (next !== confirm) {
      toast.error("تأكيد كلمة المرور غير مطابق");
      return;
    }
    if (next === current) {
      toast.error("كلمة المرور الجديدة مطابقة للكلمة الحالية");
      return;
    }
    setBusy(true);
    try {
      await changePassword({
        currentPassword: current,
        newPassword: next,
      });
      toast.success("تم تغيير كلمة المرور بنجاح");
      setPwOpen(false);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const roleLabel = user?.role ? ROLE_LABELS[user.role] : "عميل";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-gradient-to-b from-brand/8 via-white to-white px-4 py-10 text-ink sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              حسابي الشخصي
            </p>
            <h1 className="font-display mt-1 text-3xl font-extrabold tracking-tight">
              مرحباً{user?.name ? `، ${user.name}` : " بك"} 👋
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer gap-2 self-start rounded-full"
              onClick={() => navigate("/")}
            >
              <Store className="size-4" />
              العودة إلى المتجر
            </Button>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer gap-2 self-start rounded-full text-red-600 hover:text-red-700"
              onClick={handleSignOut}
            >
              <LogOut className="size-4" />
              تسجيل الخروج
            </Button>
          </div>
        </header>

        {/* Profile */}
        <Card className="rounded-3xl border-border/70 shadow-soft">
          <CardContent className="p-6">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <span className="bg-brand-grad flex size-16 shrink-0 items-center justify-center rounded-2xl text-white shadow-brand">
                <User className="size-8" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-extrabold">
                    {user?.name || "عميل تل بغداد"}
                  </h2>
                  <Badge className="cursor-default rounded-full bg-brand/10 text-brand-deep ring-1 ring-brand/25">
                    <ShieldCheck className="ms-1 size-3.5" />
                    {roleLabel}
                  </Badge>
                </div>
                <div className="mt-2 grid gap-x-6 gap-y-1.5 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-3">
                  <span className="flex items-center gap-2">
                    <Mail className="size-4 shrink-0 text-brand" />
                    <span dir="ltr" className="truncate">
                      {user?.email || "—"}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Phone className="size-4 shrink-0 text-brand" />
                    <span dir="ltr">{user?.phone || "غير محدّد"}</span>
                  </span>
                  {user?._creationTime ? (
                    <span className="flex items-center gap-2">
                      <CalendarDays className="size-4 shrink-0 text-brand" />
                      عضو منذ{" "}
                      {new Date(user._creationTime).toLocaleDateString("ar-IQ", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Login data + change password */}
        <Card className="rounded-3xl border-border/70 shadow-soft">
          <CardHeader>
            <div className="bg-brand-grad mb-3 flex size-10 items-center justify-center rounded-xl text-white shadow-brand">
              <KeyRound className="size-5" />
            </div>
            <CardTitle className="font-display text-xl font-extrabold">
              بيانات تسجيل الدخول
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              بريدك الإلكتروني هو هويتك لتسجيل الدخول — كلمة المرور محفوظة
              بشكل مشفّر ولا نعرضها أبداً.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/60 bg-muted/30 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <Mail className="size-4 shrink-0 text-brand" />
                <span className="text-muted-foreground">بريد الدخول:</span>
                <span dir="ltr" className="truncate font-medium text-ink">
                  {user?.email || "—"}
                </span>
              </div>
              <Dialog open={pwOpen} onOpenChange={setPwOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="cursor-pointer gap-2 rounded-full"
                  >
                    <Lock className="size-4" />
                    تغيير كلمة المرور
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="font-display text-lg font-extrabold">
                      تغيير كلمة المرور
                    </DialogTitle>
                    <DialogDescription>
                      أدخل كلمة المرور الحالية ثم اختر كلمة جديدة (8 أحرف على
                      الأقل). سيتم تسجيل الخروج من جميع الأجهزة الأخرى.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-2">
                    <div className="grid gap-2">
                      <Label htmlFor="current-password">كلمة المرور الحالية</Label>
                      <Input
                        id="current-password"
                        type="password"
                        autoComplete="current-password"
                        dir="ltr"
                        placeholder="••••••••"
                        value={current}
                        onChange={(e) => setCurrent(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="new-password">كلمة المرور الجديدة</Label>
                      <Input
                        id="new-password"
                        type="password"
                        autoComplete="new-password"
                        dir="ltr"
                        placeholder="8 أحرف على الأقل"
                        value={next}
                        onChange={(e) => setNext(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="confirm-password">تأكيد كلمة المرور الجديدة</Label>
                      <Input
                        id="confirm-password"
                        type="password"
                        autoComplete="new-password"
                        dir="ltr"
                        placeholder="أعد كتابة كلمة المرور الجديدة"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void submitPassword();
                        }}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      className="cursor-pointer rounded-full"
                      onClick={() => setPwOpen(false)}
                      disabled={busy}
                    >
                      إلغاء
                    </Button>
                    <Button
                      type="button"
                      className="cursor-pointer gap-2 rounded-full"
                      onClick={submitPassword}
                      disabled={busy}
                    >
                      {busy && <Loader2 className="size-4 animate-spin" />}
                      حفظ كلمة المرور
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>

        {/* My orders */}
        <Card className="rounded-3xl border-border/70 shadow-soft">
          <CardHeader>
            <div className="bg-brand-gold-grad mb-3 flex size-10 items-center justify-center rounded-xl text-white shadow-brand-gold">
              <Package className="size-5" />
            </div>
            <CardTitle className="font-display text-xl font-extrabold">
              طلباتي
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              تتبع حالة طلباتك من المتجر — تظهر هنا الطلبات التي تمت أثناء
              تسجيل دخولك.
            </p>
          </CardHeader>
          <CardContent>
            {orders === undefined ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="size-5 animate-spin text-brand" />
                جارٍ تحميل طلباتك…
              </div>
            ) : orders.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-muted/60">
                  <ShoppingBag className="size-7 text-muted-foreground/60" />
                </span>
                <p className="font-display text-base font-bold text-ink">
                  لا توجد طلبات بعد
                </p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  عندما تطلب منتجات من المتجر وأنت مسجّل الدخول، ستظهر طلباتك
                  هنا مع حالتها.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-1 cursor-pointer gap-2 rounded-full"
                  onClick={() => navigate("/")}
                >
                  <Store className="size-4" />
                  تصفح المنتجات
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {orders.map((order) => (
                  <div
                    key={order._id}
                    className="rounded-2xl border border-border/60 bg-muted/20 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-extrabold text-brand-deep">
                          {order.orderNumber}
                        </span>
                        <Badge
                          className={`cursor-default rounded-full ${
                            order.status === "cancelled"
                              ? "bg-ink/8 text-ink/60 ring-1 ring-ink/15"
                              : order.status === "delivered"
                                ? "bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/25"
                                : "bg-brand/10 text-brand-deep ring-1 ring-brand/25"
                          }`}
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatOrderDate(order._creationTime)}
                      </span>
                    </div>
                    <Separator className="my-3" />
                    <div className="space-y-1.5">
                      {order.items.map((item) => (
                        <div
                          key={`${order._id}-${item.productId}`}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0 truncate text-ink/80">
                            {item.nameAr}
                            <span className="text-muted-foreground">
                              {" "}
                              × {item.quantity}
                            </span>
                          </span>
                          <span className="shrink-0 font-medium text-ink">
                            {formatIQD(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <Separator className="my-3" />
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-muted-foreground">
                        {order.items.length} منتج
                        {order.deliveryMethod === "karbala"
                          ? " · توصيل داخل كربلاء"
                          : " · توصيل لبقية المحافظات"}
                      </span>
                      <span className="font-display text-base font-extrabold text-ink">
                        الإجمالي: {formatIQD(order.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

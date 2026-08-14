// Staff first-password activation (admin-only flow, separate from /auth).
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { api } from "@/convex/_generated/api";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Suspense, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { useNavigate } from "react-router";

/**
 * Dedicated first-password activation page for legacy staff accounts
 * (created under the old email-OTP era, so they have no password).
 *
 * This page is intentionally NOT linked from the public store or the /auth
 * page — the site owner shares this URL together with the one-time token
 * (minted via the gated HTTP endpoint) with the account holder out-of-band.
 * Server-side (adminBootstrap.setAdminFirstPassword) the flow:
 *  - refuses customers (staff accounts only),
 *  - refuses accounts that already have a password,
 *  - requires the single-use token (30-minute expiry),
 *  - stores the password ONLY as a Scrypt hash (same as the password
 *    provider) after a round-trip verification.
 */
function StaffActivate() {
  const navigate = useNavigate();
  const setAdminFirstPassword = useMutation(
    api.adminBootstrap.setAdminFirstPassword,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    const formData = new FormData(event.currentTarget);
    const email = (formData.get("email") as string).trim();
    const token = (formData.get("token") as string).trim();
    const newPassword = formData.get("newPassword") as string;
    const confirmPassword = (formData.get("confirmPassword") as string) ?? "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("يرجى إدخال بريد إلكتروني صحيح — مثال: name@example.com");
      return;
    }
    if (!token) {
      setError("يرجى إدخال رمز التفعيل الذي حصلت عليه من مدير الموقع.");
      return;
    }
    if (newPassword.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين — تأكد من إدخالهما بشكل متطابق.");
      return;
    }

    setIsLoading(true);
    try {
      await setAdminFirstPassword({ email, token, newPassword });
      setSuccessMessage(
        "تم تفعيل كلمة المرور بنجاح ✅ — يمكنك الآن تسجيل الدخول بنفس البريد الإلكتروني وكلمة المرور الجديدة.",
      );
      setIsLoading(false);
    } catch (error) {
      console.error("First-password activation error:", error);
      const message =
        error instanceof Error ? error.message : String(error);
      setError(
        message.includes("already")
          ? "هذا الحساب لديه كلمة مرور بالفعل — استخدم تسجيل الدخول أو غيّر كلمة المرور من صفحة حسابي."
          : message.includes("expired")
            ? "انتهت صلاحية رمز التفعيل — اطلب رمزاً جديداً من مدير الموقع."
            : message.includes("correct") || message.includes("صحيح")
              ? "رمز التفعيل أو البريد الإلكتروني غير صحيح. تحقق منهما وحاول مرة أخرى."
              : message.includes("فريق")
                ? "هذه الميزة متاحة لحسابات الفريق فقط."
                : message.includes("موجود")
                  ? "لا يوجد حساب فريق بهذا البريد الإلكتروني."
                  : "تعذر تفعيل كلمة المرور حالياً. حاول مرة أخرى من فضلك.",
      );
      setIsLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="flex min-h-screen flex-col bg-gradient-to-b from-brand/8 via-white to-white"
    >
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="flex h-full flex-col items-center justify-center">
          <Card className="min-w-[350px] max-w-[420px] rounded-3xl border border-ink/5 pb-0 shadow-lift">
            <CardHeader className="text-center">
              <div className="flex justify-center">
                <img
                  src="/logo.png"
                  alt="تل بغداد"
                  width={64}
                  height={64}
                  className="mb-4 mt-4 cursor-pointer rounded-xl object-contain transition-transform hover:scale-105"
                  onClick={() => navigate("/")}
                />
              </div>
              <CardTitle className="font-display text-xl font-extrabold text-ink">
                تفعيل كلمة المرور
              </CardTitle>
              <CardDescription className="text-ink/55">
                لحسابات الفريق فقط — أدخل رمز التفعيل الذي حصلت عليه من مدير
                الموقع لإنشاء كلمة المرور الأولى
              </CardDescription>
            </CardHeader>

            <CardContent>
              {successMessage ? (
                <div className="space-y-4">
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm leading-6 text-emerald-700">
                    {successMessage}
                  </p>
                  <Button
                    type="button"
                    className="w-full rounded-xl bg-ink text-white hover:bg-ink/85"
                    onClick={() => navigate("/auth")}
                  >
                    الذهاب إلى تسجيل الدخول
                    <ArrowRight className="mr-2 h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                  <div className="relative">
                    <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      name="email"
                      type="email"
                      dir="ltr"
                      placeholder="name@example.com"
                      className="rounded-xl pr-9 text-end"
                      disabled={isLoading}
                      required
                      autoComplete="email"
                    />
                  </div>
                  <div className="relative">
                    <KeyRound className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      name="token"
                      type="text"
                      dir="ltr"
                      placeholder="رمز التفعيل (من مدير الموقع)"
                      className="rounded-xl pr-9 font-mono text-end text-xs"
                      disabled={isLoading}
                      required
                      autoComplete="off"
                    />
                  </div>
                  <div className="relative">
                    <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      name="newPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="كلمة المرور الجديدة (8 أحرف على الأقل)"
                      className="rounded-xl pr-9 pl-10 text-end"
                      disabled={isLoading}
                      required
                      minLength={8}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={
                        showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:text-ink"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <div className="relative">
                    <ShieldCheck className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="تأكيد كلمة المرور الجديدة"
                      className="rounded-xl pr-9 pl-10 text-end"
                      disabled={isLoading}
                      required
                      minLength={8}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((s) => !s)}
                      aria-label={
                        showConfirmPassword
                          ? "إخفاء تأكيد كلمة المرور"
                          : "إظهار تأكيد كلمة المرور"
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:text-ink"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {error && (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-600">
                      {error}
                    </p>
                  )}

                  <Button
                    type="submit"
                    className="w-full rounded-xl bg-ink text-white hover:bg-ink/85"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                        جارٍ التفعيل...
                      </>
                    ) : (
                      <>تفعيل كلمة المرور</>
                    )}
                  </Button>
                </form>
              )}
            </CardContent>

            <CardFooter className="flex-col gap-2 pb-5">
              <p className="text-center text-xs leading-5 text-muted-foreground">
                هذه الصفحة مخصصة لحسابات الفريق التي لا تملك كلمة مرور بعد —
                لا يمكن إنشاء حساب إداري جديد من هنا.
              </p>
              <Button
                type="button"
                variant="ghost"
                className="gap-1.5 rounded-full text-xs font-semibold text-ink/60 hover:text-brand-deep"
                onClick={() => navigate("/")}
              >
                <ArrowRight className="h-3.5 w-3.5" />
                العودة إلى المتجر
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function StaffActivatePage() {
  return (
    <Suspense>
      <StaffActivate />
    </Suspense>
  );
}

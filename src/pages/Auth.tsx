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
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserX,
} from "lucide-react";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { useNavigate, useSearchParams } from "react-router";

interface AuthProps {
  redirectAfterAuth?: string;
}

function resolveRedirectAfterAuth(
  returnTo: string | null,
  fallback = "/dashboard",
) {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return returnTo;
  }
  return fallback;
}

/** Email + password sign in / sign up (the local Convex Auth `password`
 *  provider). No OTP, no third-party auth — accounts are created here.
 *  The third mode ("activate") is for legacy staff accounts (created under
 *  the old email-OTP era) that have no password yet: it lets the account
 *  holder establish their FIRST password using the one-time token that the
 *  site owner generates out-of-band (gated HTTP endpoint). Customers can
 *  never use this flow — the server rejects any non-staff account. */
type PasswordMode = "signIn" | "signUp" | "activate";

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(
    searchParams.get("returnTo"),
    redirectAfterAuth,
  );

  const [mode, setMode] = useState<PasswordMode>("signIn");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [prefillEmail, setPrefillEmail] = useState<string | null>(null);
  const ensureFirstAdmin = useMutation(api.admin.ensureFirstAdmin);
  const syncStaffRole = useMutation(api.employees.syncStaffRole);
  const setAdminFirstPassword = useMutation(
    api.adminBootstrap.setAdminFirstPassword,
  );

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(redirect);
    }
  }, [authLoading, isAuthenticated, navigate, redirect]);

  /** Shared post-auth bootstrap: first registered account becomes Super
   *  Admin BEFORE redirecting to /admin, and staff emails get their employee
   *  role. RequireAdmin also re-checks on every /admin visit as a fallback. */
  const finishSignIn = async () => {
    await ensureFirstAdmin().catch(() => {
      // Non-fatal: the admin gate retries automatically.
    });
    await syncStaffRole().catch(() => {
      // Non-fatal: RequireAdmin guards the area and the role sync can be
      // re-triggered on the next login.
    });
    navigate(redirect);
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    const email = (formData.get("email") as string).trim();
    const password = formData.get("password") as string;
    const confirmPassword = (formData.get("confirmPassword") as string) ?? "";

    // Client-side validation with clear Arabic messages.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("يرجى إدخال بريد إلكتروني صحيح — مثال: name@example.com");
      return;
    }
    if (mode === "signUp") {
      if (password.length < 8) {
        setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
        return;
      }
      if (password !== confirmPassword) {
        setError("كلمتا المرور غير متطابقتين — تأكد من إدخالهما بشكل متطابق.");
        return;
      }
    } else if (!password) {
      setError("يرجى إدخال كلمة المرور.");
      return;
    }

    setIsLoading(true);
    try {
      await signIn("password", { email, password, flow: mode });
      await finishSignIn();
    } catch (error) {
      console.error("Password sign-in error:", error);
      const message =
        error instanceof Error ? error.message : String(error);
      setError(
        mode === "signUp"
          ? "تعذر إنشاء الحساب. قد يكون هذا البريد مسجّلاً مسبقاً — جرّب تسجيل الدخول، أو استخدم بريداً إلكترونياً جديداً."
          : message.toLowerCase().includes("not found") ||
              message.toLowerCase().includes("invalid") ||
              message.toLowerCase().includes("incorrect")
            ? "البريد الإلكتروني أو كلمة المرور غير صحيحة. حاول مرة أخرى."
            : "تعذر تسجيل الدخول حالياً. حاول مرة أخرى من فضلك.",
      );
      setIsLoading(false);
    }
  };

  /** First-password activation for legacy staff accounts: email + the
   *  one-time token from the site owner + the new password. Server-side the
   *  mutation refuses customers, refuses accounts that already have a
   *  password, and consumes the token (single use, 30-minute expiry). */
  const handleActivateSubmit = async (event: FormEvent<HTMLFormElement>) => {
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
      setPrefillEmail(email);
      setMode("signIn");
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

  const handleGuestLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signIn("anonymous");
      navigate(redirect);
    } catch (error) {
      console.error("Guest login error:", error);
      setError(
        `تعذر تسجيل الدخول كزائر: ${error instanceof Error ? error.message : "خطأ غير معروف"}`,
      );
      setIsLoading(false);
    }
  };

  const switchMode = (m: PasswordMode) => {
    setMode(m);
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <div
      dir="rtl"
      className="flex min-h-screen flex-col bg-gradient-to-b from-brand/8 via-white to-white"
    >
      {/* Auth Content */}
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
                {mode === "signUp"
                  ? "إنشاء حساب جديد"
                  : mode === "activate"
                    ? "تفعيل كلمة المرور"
                    : "تسجيل الدخول"}
              </CardTitle>
              <CardDescription className="text-ink/55">
                {mode === "signUp"
                  ? "أنشئ حسابك بكلمة مرور لتتبع طلباتك ومفضلتك"
                  : mode === "activate"
                    ? "أدخل رمز التفعيل الذي حصلت عليه من مدير الموقع لإنشاء كلمة المرور الأولى"
                    : "أدخل بريدك الإلكتروني وكلمة المرور للمتابعة"}
              </CardDescription>
            </CardHeader>

            <CardContent>
              {/* Sign in / create account / activate switch */}
              <div className="grid grid-cols-3 gap-1 rounded-full border border-ink/10 bg-mist p-1">
                {(["signIn", "signUp", "activate"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => switchMode(m)}
                    className={cn(
                      "cursor-pointer rounded-full px-1 py-2 text-xs font-semibold transition-all sm:text-sm",
                      mode === m
                        ? "bg-brand text-white shadow-soft"
                        : "text-ink/55 hover:text-ink",
                    )}
                  >
                    {m === "signIn"
                      ? "تسجيل الدخول"
                      : m === "signUp"
                        ? "حساب جديد"
                        : "تفعيل كلمة المرور"}
                  </button>
                ))}
              </div>

              {successMessage && (
                <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm leading-6 text-emerald-700">
                  {successMessage}
                </p>
              )}

              {mode === "activate" ? (
                <form
                  onSubmit={handleActivateSubmit}
                  className="mt-5 space-y-3"
                >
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
                      <>
                        تفعيل كلمة المرور
                        <ArrowLeft className="mr-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                  <p className="text-center text-xs leading-5 text-muted-foreground">
                    هذه الميزة مخصصة لحسابات الفريق التي لا تملك كلمة مرور
                    بعد — لا يمكن إنشاء حساب إداري جديد من هنا.
                  </p>
                </form>
              ) : (
                <>
                  <form
                    onSubmit={handlePasswordSubmit}
                    className="mt-5 space-y-3"
                  >
                    <div className="relative">
                      <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        key={`email-${mode}-${prefillEmail ?? ""}`}
                        name="email"
                        type="email"
                        dir="ltr"
                        placeholder="name@example.com"
                        className="rounded-xl pr-9 text-end"
                        disabled={isLoading}
                        required
                        autoComplete="email"
                        defaultValue={
                          mode === "signIn" ? prefillEmail ?? "" : ""
                        }
                      />
                    </div>
                    <div className="relative">
                      <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        name="password"
                        type={showPassword ? "text" : "password"}
                        placeholder={
                          mode === "signUp"
                            ? "كلمة المرور (8 أحرف على الأقل)"
                            : "كلمة المرور"
                        }
                        className="rounded-xl pr-9 pl-10 text-end"
                        disabled={isLoading}
                        required
                        minLength={mode === "signUp" ? 8 : undefined}
                        autoComplete={
                          mode === "signUp"
                            ? "new-password"
                            : "current-password"
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={
                          showPassword
                            ? "إخفاء كلمة المرور"
                            : "إظهار كلمة المرور"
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

                    {mode === "signUp" && (
                      <div className="relative">
                        <ShieldCheck className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          name="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          placeholder="تأكيد كلمة المرور"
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
                    )}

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
                          جارٍ المعالجة...
                        </>
                      ) : (
                        <>
                          {mode === "signUp"
                            ? "إنشاء الحساب"
                            : "تسجيل الدخول"}
                          <ArrowLeft className="mr-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </form>

                  <div className="relative mt-4">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">
                        أو
                      </span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4 w-full rounded-xl"
                    onClick={handleGuestLogin}
                    disabled={isLoading}
                  >
                    <UserX className="ml-2 h-4 w-4" />
                    الدخول كزائر
                  </Button>
                </>
              )}
            </CardContent>

            <CardFooter className="flex-col gap-2 pb-5">
              <p className="text-center text-xs text-muted-foreground">
                إنشاء حسابك يعني موافقتك على شروط الاستخدام وسياسة الخصوصية في
                المتجر.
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

export default function AuthPage(props: AuthProps) {
  return (
    <Suspense>
      <Auth {...props} />
    </Suspense>
  );
}

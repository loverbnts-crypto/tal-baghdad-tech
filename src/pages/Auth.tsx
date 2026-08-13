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
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";

import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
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

/** Primary flow: email + password (the `password` provider). The OTP flow
 *  stays available as a fallback for existing code-based accounts. */
type PasswordMode = "signIn" | "signUp";
type Step = "credentials" | "otp" | { email: string };

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(
    searchParams.get("returnTo"),
    redirectAfterAuth,
  );

  const [mode, setMode] = useState<PasswordMode>("signIn");
  const [step, setStep] = useState<Step>("credentials");
  const [otp, setOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ensureFirstAdmin = useMutation(api.admin.ensureFirstAdmin);
  const syncStaffRole = useMutation(api.employees.syncStaffRole);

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
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("password", {
        email: (formData.get("email") as string).trim(),
        password: formData.get("password") as string,
        flow: mode,
      });
      await finishSignIn();
    } catch (error) {
      console.error("Password sign-in error:", error);
      setError(
        mode === "signUp"
          ? "تعذر إنشاء الحساب. تأكد من استخدام بريد إلكتروني جديد وكلمة مرور من 8 أحرف على الأقل، أو سجّل الدخول إذا كان الحساب موجوداً مسبقاً."
          : "البريد الإلكتروني أو كلمة المرور غير صحيحة. حاول مرة أخرى.",
      );
      setIsLoading(false);
    }
  };

  const handleOtpEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      setStep({ email: formData.get("email") as string });
      setIsLoading(false);
    } catch (error) {
      console.error("Email sign-in error:", error);
      setError(
        error instanceof Error
          ? error.message
          : "تعذر إرسال رمز التحقق. حاول مرة أخرى من فضلك.",
      );
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      await finishSignIn();
    } catch (error) {
      console.error("OTP verification error:", error);
      setError("رمز التحقق الذي أدخلته غير صحيح.");
      setIsLoading(false);
      setOtp("");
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

  return (
    <div dir="rtl" className="flex min-h-screen flex-col bg-gradient-to-b from-brand/8 via-white to-white">
      {/* Auth Content */}
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="flex h-full flex-col items-center justify-center">
          <Card className="min-w-[350px] rounded-3xl border border-ink/5 pb-0 shadow-lift">
            {step === "credentials" ? (
              <>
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
                    {mode === "signUp" ? "إنشاء حساب جديد" : "تسجيل الدخول"}
                  </CardTitle>
                  <CardDescription className="text-ink/55">
                    {mode === "signUp"
                      ? "أنشئ حسابك بكلمة مرور لتتبع طلباتك ومفضلتك"
                      : "أدخل بريدك الإلكتروني وكلمة المرور للمتابعة"}
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {/* Sign in / create account switch */}
                  <div className="grid grid-cols-2 gap-1 rounded-full border border-ink/10 bg-mist p-1">
                    {(["signIn", "signUp"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMode(m);
                          setError(null);
                        }}
                        className={cn(
                          "cursor-pointer rounded-full py-2 text-sm font-semibold transition-all",
                          mode === m
                            ? "bg-brand text-white shadow-soft"
                            : "text-ink/55 hover:text-ink",
                        )}
                      >
                        {m === "signIn" ? "تسجيل الدخول" : "حساب جديد"}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-3">
                    <div className="relative">
                      <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        name="email"
                        type="email"
                        placeholder="name@example.com"
                        className="rounded-xl pr-9 text-end"
                        disabled={isLoading}
                        required
                        autoComplete="email"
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
                          mode === "signUp" ? "new-password" : "current-password"
                        }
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
                    {error && <p className="text-sm text-red-500">{error}</p>}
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
                          {mode === "signUp" ? "إنشاء الحساب" : "تسجيل الدخول"}
                          <ArrowLeft className="mr-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </form>

                  {/* OTP fallback — existing code-based accounts */}
                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("otp");
                        setError(null);
                      }}
                      disabled={isLoading}
                      className="cursor-pointer text-xs font-medium text-brand hover:underline"
                    >
                      الدخول برمز تحقق عبر البريد
                    </button>
                  </div>

                  <div className="relative mt-4">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">أو</span>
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
                </CardContent>
              </>
            ) : (
              <>
                <CardHeader className="mt-4 text-center">
                  <CardTitle className="font-display text-xl font-extrabold text-ink">
                    تحقق من بريدك الإلكتروني
                  </CardTitle>
                  <CardDescription className="text-ink/55">
                    {typeof step === "string"
                      ? "أدخل بريدك الإلكتروني وسنرسل لك رمز التحقق"
                      : `أرسلنا رمز التحقق إلى ${step.email}`}
                  </CardDescription>
                </CardHeader>

                {typeof step === "string" ? (
                  <form onSubmit={handleOtpEmailSubmit}>
                    <CardContent className="pb-4">
                      <div className="relative flex items-center gap-2">
                        <div className="relative flex-1">
                          <Mail className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            name="email"
                            placeholder="name@example.com"
                            type="email"
                            className="rounded-xl pr-9 text-end"
                            disabled={isLoading}
                            required
                          />
                        </div>
                        <Button
                          type="submit"
                          variant="outline"
                          size="icon"
                          className="rounded-xl"
                          disabled={isLoading}
                          aria-label="إرسال الرمز"
                        >
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ArrowLeft className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      {error && (
                        <p className="mt-2 text-sm text-red-500">{error}</p>
                      )}
                      <p className="mt-4 text-center text-sm text-muted-foreground">
                        تفضّل استخدام كلمة المرور؟{" "}
                        <Button
                          variant="link"
                          className="h-auto p-0"
                          onClick={() => setStep("credentials")}
                        >
                          العودة لتسجيل الدخول
                        </Button>
                      </p>
                    </CardContent>
                  </form>
                ) : (
                  <form onSubmit={handleOtpSubmit}>
                    <CardContent className="pb-4">
                      <input type="hidden" name="email" value={step.email} />
                      <input type="hidden" name="code" value={otp} />

                      <div className="flex justify-center" dir="ltr">
                        <InputOTP
                          value={otp}
                          onChange={setOtp}
                          maxLength={6}
                          disabled={isLoading}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && otp.length === 6 && !isLoading) {
                              // Find the closest form and submit it
                              const form = (e.target as HTMLElement).closest("form");
                              if (form) {
                                form.requestSubmit();
                              }
                            }
                          }}
                        >
                          <InputOTPGroup>
                            {Array.from({ length: 6 }).map((_, index) => (
                              <InputOTPSlot key={index} index={index} />
                            ))}
                          </InputOTPGroup>
                        </InputOTP>
                      </div>
                      {error && (
                        <p className="mt-2 text-center text-sm text-red-500">{error}</p>
                      )}
                      <p className="mt-4 text-center text-sm text-muted-foreground">
                        لم يصلك الرمز؟{" "}
                        <Button
                          variant="link"
                          className="h-auto p-0"
                          onClick={() => setStep("otp")}
                        >
                          إعادة المحاولة
                        </Button>
                      </p>
                    </CardContent>
                    <CardFooter className="flex-col gap-2">
                      <Button
                        type="submit"
                        className="w-full rounded-xl bg-ink text-white hover:bg-ink/85"
                        disabled={isLoading || otp.length !== 6}
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                            جارٍ التحقق...
                          </>
                        ) : (
                          <>
                            تحقق من الرمز
                            <ArrowLeft className="mr-2 h-4 w-4" />
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setStep("credentials")}
                        disabled={isLoading}
                        className="w-full rounded-xl"
                      >
                        استخدام كلمة المرور بدلاً من ذلك
                      </Button>
                    </CardFooter>
                  </form>
                )}
              </>
            )}

            <div className="rounded-b-3xl border-t bg-muted px-6 py-4 text-center text-xs text-muted-foreground">
              محمي بواسطة{" "}
              <a
                href="https://freebuff.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline transition-colors hover:text-primary"
              >
                freebuff.com
              </a>
            </div>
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

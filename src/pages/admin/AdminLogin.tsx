/**
 * Admin-dashboard login — OTP for staff ONLY (super_admin / admin /
 * employee). This page is the sole entry point of the staff-otp flow; it is
 * never linked from /auth or the storefront. The server rejects every
 * non-staff email at both the request and the verification step.
 */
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
import { ConvexError } from "convex/values";
import { useAction } from "convex/react";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";

function resolveReturnTo(returnTo: string | null): string {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return returnTo;
  }
  return "/admin";
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof ConvexError) {
    const data = error.data;
    if (typeof data === "string" && data) return data;
  }
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

export default function AdminLoginPage() {
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const requestOtp = useAction(api.adminOtp.requestStaffOtp);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = resolveReturnTo(searchParams.get("returnTo"));

  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [expiresInMinutes, setExpiresInMinutes] = useState(10);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Already signed in (e.g. staff revisiting) → straight to the dashboard.
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(returnTo, { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate, returnTo]);

  // Auto-verify the moment all 6 digits are entered.
  useEffect(() => {
    if (step === "code" && code.length === 6 && !isVerifying) {
      void handleVerify();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step]);

  const handleRequestCode = async () => {
    setError(null);
    setNotice(null);
    const normalized = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setError("يرجى إدخال بريد إلكتروني صحيح — مثال: name@example.com");
      return;
    }
    setIsSending(true);
    try {
      const result = await requestOtp({ email: normalized });
      setExpiresInMinutes(result.expiresInMinutes);
      setNotice(
        `تم إرسال رمز التحقق إلى ${normalized}. تحقق من بريدك — الرمز صالح لمدة ${result.expiresInMinutes} دقائق.`,
      );
      setStep("code");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setIsSending(false);
    }
  };

  const handleVerify = async () => {
    if (code.length !== 6 || isVerifying) return;
    setError(null);
    setIsVerifying(true);
    try {
      await signIn("staff-otp", { email: email.trim(), code });
      // On success the auth state flips and the effect above navigates to
      // returnTo; keep the button in a "logging in" state until then.
      setNotice("تم التحقق — جارٍ الدخول إلى لوحة التحكم…");
    } catch (err) {
      setError(extractErrorMessage(err));
      setIsVerifying(false);
    }
  };

  const handleEmailSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleRequestCode();
  };

  return (
    <div
      dir="rtl"
      className="flex min-h-screen flex-col bg-gradient-to-b from-brand/8 via-white to-white"
    >
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-[420px] rounded-3xl border border-ink/5 pb-0 shadow-lift">
          {/* Gold brand bar */}
          <div className="h-1.5 w-full rounded-t-3xl bg-gradient-to-l from-gold via-brand to-gold" />

          <CardHeader className="text-center">
            <div className="flex justify-center">
              <span className="mb-4 mt-4 flex size-16 items-center justify-center rounded-2xl bg-gold/12 text-gold-deep ring-1 ring-gold/30">
                <ShieldCheck className="size-8" />
              </span>
            </div>
            <CardTitle className="font-display text-xl font-extrabold text-ink">
              دخول لوحة التحكم
            </CardTitle>
            <CardDescription className="text-ink/55">
              منطقة مخصصة لفريق عمل متجر تل بغداد — مدير عام، مشرف، أو موظف
            </CardDescription>
          </CardHeader>

          <CardContent>
            {/* Step indicator */}
            <div className="mb-5 flex items-center justify-center gap-2 text-xs font-semibold text-ink/50">
              <span
                className={
                  step === "email"
                    ? "flex size-6 items-center justify-center rounded-full bg-brand text-white"
                    : "flex size-6 items-center justify-center rounded-full bg-brand/15 text-brand"
                }
              >
                1
              </span>
              <span className="text-ink/70">البريد الإلكتروني</span>
              <span className="mx-1 h-px w-6 bg-ink/15" />
              <span
                className={
                  step === "code"
                    ? "flex size-6 items-center justify-center rounded-full bg-brand text-white"
                    : "flex size-6 items-center justify-center rounded-full bg-mist text-ink/40"
                }
              >
                2
              </span>
              <span className={step === "code" ? "text-ink/70" : ""}>
                رمز التحقق
              </span>
            </div>

            {notice && (
              <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm leading-6 text-emerald-700">
                {notice}
              </p>
            )}
            {error && (
              <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-600">
                {error}
              </p>
            )}

            {step === "email" ? (
              <form onSubmit={handleEmailSubmit} className="space-y-3">
                <div className="relative">
                  <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="email"
                    dir="ltr"
                    placeholder="name@example.com"
                    className="rounded-xl pr-9 text-end"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSending}
                    required
                    autoComplete="email"
                    autoFocus
                  />
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  سنرسل رمزاً مكوّناً من 6 أرقام إلى هذا البريد — فقط إذا كان
                  مسجّلاً كأحد أعضاء فريق العمل.
                </p>
                <Button
                  type="submit"
                  className="w-full rounded-xl bg-ink text-white hover:bg-ink/85"
                  disabled={isSending}
                >
                  {isSending ? (
                    <>
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                      جارٍ إرسال الرمز…
                    </>
                  ) : (
                    <>
                      إرسال رمز التحقق
                      <ArrowLeft className="mr-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-ink/10 bg-mist px-3 py-2.5">
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span dir="ltr" className="text-ink/80">
                      {email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setError(null);
                      setNotice(null);
                    }}
                    className="cursor-pointer text-xs font-semibold text-brand hover:text-brand-deep"
                  >
                    تغيير البريد
                  </button>
                </div>

                <div className="flex justify-center py-2">
                  <InputOTP
                    maxLength={6}
                    value={code}
                    onChange={setCode}
                    dir="ltr"
                    disabled={isVerifying}
                    autoFocus
                  >
                    <InputOTPGroup>
                      {Array.from({ length: 6 }).map((_, index) => (
                        <InputOTPSlot
                          key={index}
                          index={index}
                          className="mx-0.5 h-12 w-10 rounded-lg border border-ink/15 bg-white text-lg font-bold text-ink data-[active=true]:border-gold data-[active=true]:ring-2 data-[active=true]:ring-gold/30"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </div>

                <Button
                  type="button"
                  className="w-full rounded-xl bg-brand text-white hover:bg-brand/90"
                  disabled={isVerifying || code.length !== 6}
                  onClick={() => void handleVerify()}
                >
                  {isVerifying ? (
                    <>
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                      جارٍ التحقق والدخول…
                    </>
                  ) : (
                    <>
                      <KeyRound className="ml-2 h-4 w-4" />
                      دخول لوحة التحكم
                    </>
                  )}
                </Button>

                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    الرمز صالح لمدة {expiresInMinutes} دقائق
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRequestCode()}
                    disabled={isSending}
                    className="flex cursor-pointer items-center gap-1 font-semibold text-brand hover:text-brand-deep disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSending ? "animate-spin" : ""}`}
                    />
                    إعادة إرسال الرمز
                  </button>
                </div>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex-col gap-2 pb-5">
            <Button
              type="button"
              variant="ghost"
              className="gap-1.5 rounded-full text-xs font-semibold text-ink/60 hover:text-brand-deep"
              onClick={() => navigate("/")}
            >
              <Store className="h-4 w-4" />
              العودة إلى المتجر
            </Button>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" />
              عميل المتجر؟ تسجيل الدخول
              <button
                type="button"
                onClick={() => navigate("/auth")}
                className="cursor-pointer font-semibold text-brand hover:text-brand-deep"
              >
                من هنا
              </button>
              <ArrowRight className="h-3 w-3" />
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

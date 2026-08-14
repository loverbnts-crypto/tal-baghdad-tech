import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/convex/_generated/api";
import {
  hasSectionAccess,
  isStaffRole,
  type AdminSection,
} from "@/convex/roles";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "convex/react";
import { Crown, Loader2, Lock, LogOut, ShieldX, Store } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";

/**
 * Guards the whole private admin area:
 * 1. waits for auth to settle,
 * 2. sends signed-out users to the dedicated staff OTP login (/admin/login,
 *    preserving the returnTo path) — NOT the customer /auth page,
 * 3. runs the first-admin bootstrap for the first registered (non-anonymous)
 *    account and waits for the role to be saved before rendering the dashboard,
 * 4. shows a branded access-denied screen only for signed-in users who are
 *    genuinely not eligible (bootstrap permanently consumed by another account).
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, user, signOut } = useAuth();
  const ensureFirstAdmin = useMutation(api.admin.ensureFirstAdmin);
  const location = useLocation();
  const navigate = useNavigate();
  const [bootstrapTimedOut, setBootstrapTimedOut] = useState(false);

  // A signed-in, non-anonymous, non-staff user is a candidate for the
  // first-admin bootstrap (the server makes the final decision).
  const shouldBootstrap =
    !!isAuthenticated &&
    !!user &&
    !user.isAnonymous &&
    !isStaffRole(user.role);

  // Fire the bootstrap the moment we detect a candidate and cap the wait so
  // ineligible accounts fall through to the denied screen instead of hanging.
  useEffect(() => {
    if (!shouldBootstrap) return;
    setBootstrapTimedOut(false);
    void ensureFirstAdmin().catch(() => {
      // Non-fatal: if granted, the user role updates reactively; otherwise we
      // time out below and show the denied screen.
    });
    const timer = setTimeout(() => setBootstrapTimedOut(true), 4000);
    return () => clearTimeout(timer);
  }, [shouldBootstrap, ensureFirstAdmin]);

  if (isLoading) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-mist"
      >
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-6 animate-spin text-brand" />
          <p className="text-sm text-muted-foreground">جارٍ التحقق من الصلاحيات…</p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/admin/login?returnTo=${encodeURIComponent(returnTo)}`}
        replace
      />
    );
  }

  // First-admin bootstrap in progress — the first registered account is being
  // promoted to Super Admin right now; wait for the saved role to reach the UI.
  if (shouldBootstrap && !bootstrapTimedOut) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-mist"
      >
        <div className="flex flex-col items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-gold/12 text-gold-deep ring-1 ring-gold/30">
            <Crown className="size-7" />
          </span>
          <div className="text-center">
            <p className="text-sm font-bold text-ink">
              جارٍ تفعيل حساب المدير العام…
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              أول حساب مسجّل يصبح مديراً عاماً تلقائياً — لحظات قليلة
            </p>
          </div>
          <Loader2 className="size-5 animate-spin text-brand" />
        </div>
      </main>
    );
  }

  if (!isStaffRole(user?.role)) {
    const handleSignOut = async () => {
      await signOut();
      navigate("/");
    };
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-mist px-4"
      >
        <div className="w-full max-w-md rounded-3xl border border-ink/5 bg-white p-8 text-center shadow-lift">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand/10 text-brand">
            <Lock className="size-7" />
          </div>
          <h1 className="font-display mt-5 text-2xl font-extrabold text-ink">
            منطقة محظورة
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            لوحة التحكم هذه مخصصة لفريق عمل متجر تل بغداد فقط (مدير عام، مشرف،
            أو موظف). حسابك الحالي لا يملك صلاحية الدخول إلى هذه المنطقة.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="gap-2 rounded-full"
              onClick={() => navigate("/")}
            >
              <Store className="size-4" />
              العودة إلى المتجر
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="gap-2 rounded-full text-brand hover:text-brand-deep"
              onClick={handleSignOut}
            >
              <LogOut className="size-4" />
              تسجيل الخروج
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return children;
}

/**
 * Guards a single admin section by the current user's role
 * (see src/convex/roles.ts SECTION_PERMISSIONS) merged with the effective
 * permissions stored in Convex, so permission toggles from the Team
 * Management page take real effect on every admin route.
 */
export function RequireSection({
  section,
  children,
}: {
  section: AdminSection;
  children: ReactNode;
}) {
  const { isLoading, user } = useAuth();
  const effective = useQuery(api.employees.effectiveSections);
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-brand" />
          جارٍ التحقق من الصلاحيات…
        </div>
      </div>
    );
  }

  // Fall back to the static role defaults while the effective permissions
  // are still loading, then enforce the server-computed set once available.
  const allowed =
    effective?.sections?.includes(section) ??
    hasSectionAccess(user?.role, section);

  if (!allowed) {
    return (
      <Card className="rounded-3xl border-dashed border-ink/15 bg-white/70 shadow-soft">
        <CardContent className="flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-brand/10 text-brand ring-1 ring-brand/20">
            <ShieldX className="size-8" />
          </span>
          <div>
            <h3 className="font-display text-lg font-extrabold text-ink">
              صلاحيات غير كافية
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              هذا القسم غير متاح لدورك الحالي في لوحة التحكم. تواصل مع المدير
              العام لترقية صلاحياتك.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            onClick={() => navigate("/admin")}
          >
            العودة إلى نظرة عامة
          </Button>
        </CardContent>
      </Card>
    );
  }

  return children;
}

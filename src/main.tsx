import { Toaster } from "@/components/ui/sonner";
import { RequireAdmin, RequireSection } from "@/components/RequireAdmin";
import { RequireAuth } from "@/components/RequireAuth";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import React, { StrictMode, useEffect, useLayoutEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import "./index.css";

// Lazy load route components for better code splitting
const Landing = lazy(() => import("./pages/Landing.tsx"));
const AuthPage = lazy(() => import("./pages/Auth.tsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.tsx"));
const Checkout = lazy(() => import("./pages/Checkout.tsx"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess.tsx"));
const PolicyPage = lazy(() => import("./pages/PolicyPage.tsx"));
const WishlistPage = lazy(() => import("./pages/Wishlist.tsx"));
const ProductDetailsPage = lazy(() => import("./pages/ProductDetailsPage.tsx"));
const ComparePage = lazy(() => import("./pages/ComparePage.tsx"));
const InstallmentsPage = lazy(() => import("./pages/Installments.tsx"));
const RepairPage = lazy(() => import("./pages/Repair.tsx"));
const RepairTrackPage = lazy(() => import("./pages/RepairTrack.tsx"));
const WarrantyPage = lazy(() => import("./pages/Warranty.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const StaffActivatePage = lazy(() => import("./pages/StaffPasswordActivate.tsx"));

// Private admin area (separate from the public customer site)
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout.tsx"));
const AdminOverview = lazy(() => import("./pages/admin/AdminOverview.tsx"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts.tsx"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders.tsx"));
const AdminCustomers = lazy(() => import("./pages/admin/AdminCustomers.tsx"));
const AdminInquiries = lazy(() => import("./pages/admin/AdminInquiries.tsx"));
const AdminCoupons = lazy(() => import("./pages/admin/AdminCoupons.tsx"));
const AdminInstallments = lazy(() => import("./pages/admin/AdminInstallments.tsx"));
const AdminRepairs = lazy(() => import("./pages/admin/AdminRepairs.tsx"));
const AdminWarranties = lazy(() => import("./pages/admin/AdminWarranties.tsx"));
const AdminCms = lazy(() => import("./pages/admin/AdminCms.tsx"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings.tsx"));
const AdminEmployees = lazy(() => import("./pages/admin/AdminEmployees.tsx"));

// The dev toolbar pulls a heavy DOM-snapshot library (snapdom) plus
// framer-motion into whatever chunk imports it. In the published site it
// renders nothing, so it is lazy-loaded with an empty fallback: its chunk is
// never fetched in production, keeping the critical bundle lean and the
// first paint fast. (A <Suspense fallback={null}> is safe here because the
// toolbar contributes no visible UI in production.)
const VlyToolbar = lazy(() => import("../vly-toolbar-readonly.tsx"));

// Simple brand loading fallback for route transitions
function RouteLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-4">
        <img
          src="/logo.png"
          alt="شعار تل بغداد"
          className="h-20 w-20 animate-pulse rounded-full object-contain shadow-soft ring-1 ring-gold/40"
        />
        <div className="h-1.5 w-28 animate-pulse overflow-hidden rounded-full bg-brand-grad" />
      </div>
    </div>
  );
}

/** Silent error boundary — if VlyToolbar crashes it renders nothing instead of
 *  crashing the whole app (e.g. hook errors in WebContainer environment). */
class ToolbarErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error) {
    console.warn("[VlyToolbar] Caught error, toolbar disabled:", err.message);
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/** Hard guard so runtime errors never leave the preview as a blank page. */
class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };
  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }
  componentDidCatch(err: Error) {
    console.error("[WebContainer preview] Root crash:", err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
          <div className="max-w-lg text-center">
            <p className="text-sm font-semibold">Preview runtime error</p>
            <p className="mt-2 text-xs text-muted-foreground break-words">
              {this.state.message}
            </p>
            {this.state.stack && (
              <pre className="mt-3 text-left text-[10px] leading-4 text-muted-foreground/80 max-h-40 overflow-auto rounded border border-border/60 p-2">
                {this.state.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Pin the Convex client to the verified deployment that hosts this store's
// functions AND data (fantastic-roadrunner-877, project 9d578f7e-...).
//
// The published build previously relied on the platform-injected
// VITE_CONVEX_URL, which at publish time pointed at a different deployment
// running the OLD version of cms:publicContent that throws on an empty CMS
// collection -> "CONVEX Q(cms:publicContent) Server Error" on the live site
// while Preview (dev deployment, fixed function) worked. We verified over
// HTTP that cms:publicContent returns content on this pinned deployment.
//
// NOTE: a `|| fallback` on VITE_CONVEX_URL would NOT fix the published site
// (the injected value is present-but-wrong, so the fallback never triggers);
// the client must be hard-pinned. If this deployment is ever recreated under
// a new name, update this constant.
const convex = new ConvexReactClient(
  "https://fantastic-roadrunner-877.convex.cloud",
);

/** Warm the most common lazy chunks right after first paint so navigating to
 *  the auth page, the customer dashboard, the admin area or a product page
 *  feels instant.
 *
 *  Warming is strictly best-effort: if the dev server is mid-recompile when
 *  the prefetch fires, a chunk can fail to fetch. Each failure is swallowed
 *  (Promise.allSettled — never an unhandled rejection or Vite build error)
 *  and retried once after the server settles. The router's lazy() still loads
 *  the same chunks on demand when the user actually navigates there, so the
 *  prefetch is a pure speed optimization that can never break the build. */
function PrefetchChunks() {
  useEffect(() => {
    const targets = () => [
      import("./pages/Auth.tsx"),
      import("./pages/Dashboard.tsx"),
      import("./pages/admin/AdminLayout.tsx"),
      // The most-clicked public destination: product cards open details.
      import("./pages/ProductDetailsPage.tsx"),
    ];
    const warm = (retry: boolean) => {
      void Promise.allSettled(targets()).then((results) => {
        if (retry && results.some((r) => r.status === "rejected")) {
          window.setTimeout(() => warm(false), 2500);
        }
      });
    };
    const idle =
      (window as {
        requestIdleCallback?: (cb: () => void, opts?: unknown) => number;
      }).requestIdleCallback ??
      ((cb: () => void) => window.setTimeout(cb, 400) as unknown as number);
    const timer = idle(() => warm(true));
    return () => {
      if (typeof timer === "number") window.clearTimeout(timer);
    };
  }, []);
  return null;
}

function RouteSyncer() {
  const location = useLocation();
  useEffect(() => {
    window.parent.postMessage(
      { type: "iframe-route-change", path: location.pathname },
      "*",
    );
  }, [location.pathname]);

  /* Every internal navigation starts at the very top of the new page.
     Declarative <BrowserRouter> does not restore scroll position, so a new
     page used to mount at whatever offset the previous page was scrolled to —
     that is why pages opened from the middle/bottom. `useLayoutEffect` fires
     before paint, so the top of the destination page (header/navbar) is
     visible immediately for: nav links, category links, product pages,
     programmatic navigate() calls, and browser back/forward — all of which
     change location.pathname. Hash-only navigation (in-page anchors like
     #products) does not change the pathname and keeps its own smooth-scroll
     behaviour. */
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "navigate") {
        if (event.data.direction === "back") window.history.back();
        if (event.data.direction === "forward") window.history.forward();
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}


createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      <Suspense fallback={null}>
        <ToolbarErrorBoundary>
          <VlyToolbar />
        </ToolbarErrorBoundary>
      </Suspense>
      <ConvexAuthProvider client={convex}>
        <BrowserRouter>
          <RouteSyncer />
          <PrefetchChunks />
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route
                path="/order-success/:orderNumber"
                element={<OrderSuccess />}
              />
              <Route path="/policy/:policyKey" element={<PolicyPage />} />
              <Route
                path="/auth"
                element={<AuthPage redirectAfterAuth="/dashboard" />}
              />
              <Route
                path="/staff/activate"
                element={<StaffActivatePage />}
              />
              <Route
                path="/wishlist"
                element={
                  <RequireAuth>
                    <WishlistPage />
                  </RequireAuth>
                }
              />
              <Route path="/product/:id" element={<ProductDetailsPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/installments" element={<InstallmentsPage />} />
              <Route path="/repair" element={<RepairPage />} />
              <Route path="/repair-track" element={<RepairTrackPage />} />
              <Route path="/warranty" element={<WarrantyPage />} />
              <Route
                path="/dashboard"
                element={
                  <RequireAuth>
                    <Dashboard />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin"
                element={
                  <RequireAdmin>
                    <AdminLayout />
                  </RequireAdmin>
                }
              >
                <Route index element={<AdminOverview />} />
                <Route
                  path="products"
                  element={
                    <RequireSection section="products">
                      <AdminProducts />
                    </RequireSection>
                  }
                />
                <Route
                  path="orders"
                  element={
                    <RequireSection section="orders">
                      <AdminOrders />
                    </RequireSection>
                  }
                />
                <Route
                  path="installments"
                  element={
                    <RequireSection section="installments">
                      <AdminInstallments />
                    </RequireSection>
                  }
                />
                <Route
                  path="repairs"
                  element={
                    <RequireSection section="repairs">
                      <AdminRepairs />
                    </RequireSection>
                  }
                />
                <Route
                  path="warranties"
                  element={
                    <RequireSection section="warranties">
                      <AdminWarranties />
                    </RequireSection>
                  }
                />
                <Route
                  path="customers"
                  element={
                    <RequireSection section="customers">
                      <AdminCustomers />
                    </RequireSection>
                  }
                />
                <Route
                  path="inquiries"
                  element={
                    <RequireSection section="inquiries">
                      <AdminInquiries />
                    </RequireSection>
                  }
                />
                <Route
                  path="coupons"
                  element={
                    <RequireSection section="coupons">
                      <AdminCoupons />
                    </RequireSection>
                  }
                />
                <Route
                  path="cms"
                  element={
                    <RequireSection section="cms">
                      <AdminCms />
                    </RequireSection>
                  }
                />
                <Route
                  path="employees"
                  element={
                    <RequireSection section="employees">
                      <AdminEmployees />
                    </RequireSection>
                  }
                />
                <Route
                  path="settings"
                  element={
                    <RequireSection section="settings">
                      <AdminSettings />
                    </RequireSection>
                  }
                />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </ConvexAuthProvider>
    </RootErrorBoundary>
  </StrictMode>,
);

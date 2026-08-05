import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  hasSectionAccess,
  ROLE_LABELS,
  ROLES,
  type AdminSection,
  type Role,
} from "@/convex/roles";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import {
  getSeenNewOrders,
  playNewOrderSound,
  setSeenNewOrders,
} from "@/lib/orders-utils";
import {
  getSeenNewInquiries,
  setSeenNewInquiries,
} from "@/lib/inquiries-utils";
import {
  getSeenNewInstallments,
  setSeenNewInstallments,
} from "@/lib/installments-utils";
import {
  getSeenNewRepairs,
  setSeenNewRepairs,
} from "@/lib/repairs-utils";
import {
  getSeenWarrantyClaims,
  setSeenWarrantyClaims,
} from "@/lib/warranties-utils";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  BadgeCheck,
  Bell,
  ClipboardCheck,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  PenSquare,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  TicketPercent,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  section: AdminSection;
  end?: boolean;
  badgeKey?: "orders" | "inquiries" | "installments" | "repairs" | "warranties";
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/admin",
    label: "نظرة عامة",
    icon: LayoutDashboard,
    section: "overview",
    end: true,
  },
  { to: "/admin/products", label: "المنتجات", icon: Package, section: "products" },
  { to: "/admin/orders", label: "الطلبات", icon: ShoppingCart, section: "orders", badgeKey: "orders" },
  { to: "/admin/installments", label: "طلبات التقسيط", icon: ClipboardCheck, section: "installments", badgeKey: "installments" },
  { to: "/admin/repairs", label: "الصيانة", icon: Wrench, section: "repairs", badgeKey: "repairs" },
  { to: "/admin/warranties", label: "الضمان", icon: BadgeCheck, section: "warranties", badgeKey: "warranties" },
  { to: "/admin/customers", label: "العملاء", icon: Users, section: "customers" },
  { to: "/admin/inquiries", label: "الاستفسارات والرسائل", icon: MessageSquareText, section: "inquiries", badgeKey: "inquiries" },
  { to: "/admin/coupons", label: "الكوبونات والخصومات", icon: TicketPercent, section: "coupons" },
  { to: "/admin/cms", label: "إدارة محتوى الموقع", icon: PenSquare, section: "cms" },
  { to: "/admin/employees", label: "فريق العمل", icon: Users, section: "employees" },
  { to: "/admin/settings", label: "الإعدادات", icon: Settings, section: "settings" },
];

function BrandHeader() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white ring-1 ring-gold/40 shadow-soft">
        <img
          src="/logo.png"
          alt="شعار تل بغداد"
          className="size-9 object-contain"
        />
      </div>
      <div className="min-w-0">
        <p className="font-display truncate text-base font-extrabold text-ink">
          تل بغداد
        </p>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="size-3 text-gold-deep" />
          <span className="text-[11px] font-semibold text-muted-foreground">
            لوحة التحكم
          </span>
        </div>
      </div>
    </div>
  );
}

/** Reactively tracks the new-orders count and chimes when it rises. */
function useNewOrderAlerts(): number {
  const stats = useQuery(api.orders.stats);

  useEffect(() => {
    if (stats === undefined) return;
    const seen = getSeenNewOrders();
    if (stats.newCount > seen) {
      playNewOrderSound();
    }
    setSeenNewOrders(stats.newCount);
  }, [stats]);

  return stats?.newCount ?? 0;
}

/** Reactively tracks the new-inquiries count and chimes when it rises. */
function useNewInquiryAlerts(): number {
  const stats = useQuery(api.inquiries.stats);

  useEffect(() => {
    if (stats === undefined) return;
    const seen = getSeenNewInquiries();
    if (stats.newCount > seen) {
      playNewOrderSound();
    }
    setSeenNewInquiries(stats.newCount);
  }, [stats]);

  return stats?.newCount ?? 0;
}

/** Reactively tracks the pending-installment-requests count and chimes when it rises. */
function useNewInstallmentAlerts(): number {
  const stats = useQuery(api.installments.stats);

  useEffect(() => {
    if (stats === undefined) return;
    const seen = getSeenNewInstallments();
    if (stats.pending > seen) {
      playNewOrderSound();
    }
    setSeenNewInstallments(stats.pending);
  }, [stats]);

  return stats?.pending ?? 0;
}

/** Reactively tracks the new repair requests (received) and chimes when it rises. */
function useNewRepairAlerts(): number {
  const stats = useQuery(api.repairs.stats);

  useEffect(() => {
    if (stats === undefined) return;
    const seen = getSeenNewRepairs();
    if (stats.received > seen) {
      playNewOrderSound();
    }
    setSeenNewRepairs(stats.received);
  }, [stats]);

  return stats?.received ?? 0;
}

/** Reactively tracks pending warranty claims and chimes when they rise. */
function useNewWarrantyClaimAlerts(): number {
  const stats = useQuery(api.warranties.stats);

  useEffect(() => {
    if (stats === undefined) return;
    const seen = getSeenWarrantyClaims();
    if (stats.pendingClaims > seen) {
      playNewOrderSound();
    }
    setSeenWarrantyClaims(stats.pendingClaims);
  }, [stats]);

  return stats?.pendingClaims ?? 0;
}

/*
 * The list queries below live in dedicated children that are only rendered
 * while their dropdown is open. The badge count already comes from the cheap
 * stats query, so we never pull up to 500 documents eagerly on every admin
 * page load — only when the staff member actually opens the bell.
 */

const InstallmentsList = memo(function InstallmentsList({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const data = useQuery(api.installments.list, { status: "pending" });

  if (data === undefined) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        جارٍ التحميل…
      </div>
    );
  }
  const requests = data?.requests ?? [];
  if (requests.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        لا توجد طلبات تقسيط جديدة 🎉
      </div>
    );
  }
  return (
    <div className="max-h-72 overflow-y-auto">
      {requests.slice(0, 6).map((r) => (
        <DropdownMenuItem
          key={r._id}
          className="cursor-pointer items-start gap-2 py-2.5"
          onClick={onNavigate}
        >
          <span className="mt-0.5 flex size-2 shrink-0 rounded-full bg-brand" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink">
              {r.requestNumber} — {r.customer.fullName}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {r.customer.province} · {r.installment.productName}
            </span>
          </span>
          <span className="shrink-0 text-xs font-black text-brand">
            {r.installment.monthlyPayment.toLocaleString("en-US")} د.ع/شهر
          </span>
        </DropdownMenuItem>
      ))}
    </div>
  );
});

const RepairsList = memo(function RepairsList({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const data = useQuery(api.repairs.list, { status: "received" });

  if (data === undefined) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        جارٍ التحميل…
      </div>
    );
  }
  const repairs = data?.repairs ?? [];
  if (repairs.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        لا توجد طلبات صيانة جديدة 🎉
      </div>
    );
  }
  return (
    <div className="max-h-72 overflow-y-auto">
      {repairs.slice(0, 6).map((r) => (
        <DropdownMenuItem
          key={r._id}
          className="cursor-pointer items-start gap-2 py-2.5"
          onClick={onNavigate}
        >
          <span className="mt-0.5 flex size-2 shrink-0 rounded-full bg-brand" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink">
              {r.requestNumber} — {r.customer.fullName}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {r.device.brand} {r.device.model} · {r.problem.category}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground">
            {r.customer.governorate}
          </span>
        </DropdownMenuItem>
      ))}
    </div>
  );
});

const WarrantyClaimsList = memo(function WarrantyClaimsList({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const data = useQuery(api.warranties.list, {});

  if (data === undefined) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        جارٍ التحميل…
      </div>
    );
  }
  const claims = (data?.warranties ?? []).filter((w) => w.status !== "void");
  if (claims.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        لا توجد مطالبات ضمان معلقة 🎉
      </div>
    );
  }
  return (
    <div className="max-h-72 overflow-y-auto">
      {claims.slice(0, 6).map((w) => (
        <DropdownMenuItem
          key={w._id}
          className="cursor-pointer items-start gap-2 py-2.5"
          onClick={onNavigate}
        >
          <span className="mt-0.5 flex size-2 shrink-0 rounded-full bg-brand" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink">
              {w.warrantyNumber} — {w.customerName}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {w.productName}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground">
            {w.customerPhone}
          </span>
        </DropdownMenuItem>
      ))}
    </div>
  );
});

const NewOrdersList = memo(function NewOrdersList({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const newOrders = useQuery(api.orders.list, { status: "new" });

  if (newOrders === undefined) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        جارٍ التحميل…
      </div>
    );
  }
  if (newOrders.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        لا توجد طلبات جديدة 🎉
      </div>
    );
  }
  return (
    <div className="max-h-72 overflow-y-auto">
      {newOrders.slice(0, 6).map((o) => (
        <DropdownMenuItem
          key={o._id}
          className="cursor-pointer items-start gap-2 py-2.5"
          onClick={onNavigate}
        >
          <span className="mt-0.5 flex size-2 shrink-0 rounded-full bg-brand" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink">
              {o.orderNumber} — {o.customer.name}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {o.customer.governorate} ·{" "}
              {new Date(o._creationTime).toLocaleTimeString("ar-IQ", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </span>
          <span className="shrink-0 text-xs font-black text-brand">
            {o.total.toLocaleString("en-US")} د.ع
          </span>
        </DropdownMenuItem>
      ))}
    </div>
  );
});

const NewInquiriesList = memo(function NewInquiriesList({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const newInquiries = useQuery(api.inquiries.list, { status: "new" });

  if (newInquiries === undefined) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        جارٍ التحميل…
      </div>
    );
  }
  if (newInquiries.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        لا توجد رسائل جديدة 🎉
      </div>
    );
  }
  return (
    <div className="max-h-72 overflow-y-auto">
      {newInquiries.slice(0, 6).map((i) => (
        <DropdownMenuItem
          key={i._id}
          className="cursor-pointer items-start gap-2 py-2.5"
          onClick={onNavigate}
        >
          <span className="mt-0.5 flex size-2 shrink-0 rounded-full bg-brand" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink">
              {i.subject}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {i.name} · {i.phone}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground">
            {new Date(i._creationTime).toLocaleTimeString("ar-IQ", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </DropdownMenuItem>
      ))}
    </div>
  );
});

const NewInstallmentsBell = memo(function NewInstallmentsBell() {
  const newCount = useNewInstallmentAlerts();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const goToList = useCallback(() => {
    setOpen(false);
    navigate("/admin/installments");
  }, [navigate]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`طلبات تقسيط جديدة: ${newCount}`}
          className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:shadow-gold active:scale-90"
        >
          <ClipboardCheck className="size-4.5" />
          {newCount > 0 && (
            <span
              key={newCount}
              className="bg-brand absolute -top-1 -left-1 flex size-5 animate-[pop_0.3s_ease] items-center justify-center rounded-full text-[10px] font-bold text-white shadow-brand"
            >
              {newCount > 9 ? "9+" : newCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between font-display text-sm font-extrabold text-ink">
          طلبات تقسيط قيد المراجعة
          {newCount > 0 && (
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
              {newCount}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <InstallmentsList onNavigate={goToList} />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer justify-center text-brand"
          onClick={goToList}
        >
          عرض كل الطلبات
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

const NewRepairsBell = memo(function NewRepairsBell() {
  const newCount = useNewRepairAlerts();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const goToList = useCallback(() => {
    setOpen(false);
    navigate("/admin/repairs");
  }, [navigate]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`طلبات صيانة جديدة: ${newCount}`}
          className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:shadow-gold active:scale-90"
        >
          <Wrench className="size-4.5" />
          {newCount > 0 && (
            <span
              key={newCount}
              className="bg-brand absolute -top-1 -left-1 flex size-5 animate-[pop_0.3s_ease] items-center justify-center rounded-full text-[10px] font-bold text-white shadow-brand"
            >
              {newCount > 9 ? "9+" : newCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between font-display text-sm font-extrabold text-ink">
          طلبات صيانة جديدة
          {newCount > 0 && (
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
              {newCount}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <RepairsList onNavigate={goToList} />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer justify-center text-brand"
          onClick={goToList}
        >
          عرض كل الطلبات
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

const NewWarrantyClaimsBell = memo(function NewWarrantyClaimsBell() {
  const newCount = useNewWarrantyClaimAlerts();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const goToList = useCallback(() => {
    setOpen(false);
    navigate("/admin/warranties");
  }, [navigate]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`مطالبات ضمان معلقة: ${newCount}`}
          className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:shadow-gold active:scale-90"
        >
          <BadgeCheck className="size-4.5" />
          {newCount > 0 && (
            <span
              key={newCount}
              className="bg-brand absolute -top-1 -left-1 flex size-5 animate-[pop_0.3s_ease] items-center justify-center rounded-full text-[10px] font-bold text-white shadow-brand"
            >
              {newCount > 9 ? "9+" : newCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between font-display text-sm font-extrabold text-ink">
          مطالبات الضمان المعلقة
          {newCount > 0 && (
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
              {newCount}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <WarrantyClaimsList onNavigate={goToList} />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer justify-center text-brand"
          onClick={goToList}
        >
          عرض كل الشهادات
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

const NewOrdersBell = memo(function NewOrdersBell() {
  const newCount = useNewOrderAlerts();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const goToList = useCallback(() => {
    setOpen(false);
    navigate("/admin/orders");
  }, [navigate]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`طلبات جديدة: ${newCount}`}
          className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:shadow-gold active:scale-90"
        >
          <Bell className="size-4.5" />
          {newCount > 0 && (
            <span
              key={newCount}
              className="bg-brand absolute -top-1 -left-1 flex size-5 animate-[pop_0.3s_ease] items-center justify-center rounded-full text-[10px] font-bold text-white shadow-brand"
            >
              {newCount > 9 ? "9+" : newCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between font-display text-sm font-extrabold text-ink">
          الطلبات الجديدة
          {newCount > 0 && (
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
              {newCount}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <NewOrdersList onNavigate={goToList} />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer justify-center text-brand"
          onClick={goToList}
        >
          عرض كل الطلبات
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

const NewInquiriesBell = memo(function NewInquiriesBell() {
  const newCount = useNewInquiryAlerts();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const goToList = useCallback(() => {
    setOpen(false);
    navigate("/admin/inquiries");
  }, [navigate]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`رسائل جديدة: ${newCount}`}
          className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:shadow-gold active:scale-90"
        >
          <MessageSquareText className="size-4.5" />
          {newCount > 0 && (
            <span
              key={newCount}
              className="bg-brand absolute -top-1 -left-1 flex size-5 animate-[pop_0.3s_ease] items-center justify-center rounded-full text-[10px] font-bold text-white shadow-brand"
            >
              {newCount > 9 ? "9+" : newCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between font-display text-sm font-extrabold text-ink">
          رسائل جديدة
          {newCount > 0 && (
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
              {newCount}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <NewInquiriesList onNavigate={goToList} />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer justify-center text-brand"
          onClick={goToList}
        >
          عرض كل الرسائل
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

const SidebarNav = memo(function SidebarNav({
  role,
  allowedSections,
  newOrdersCount = 0,
  newInquiriesCount = 0,
  newInstallmentsCount = 0,
  newRepairsCount = 0,
  newWarrantyClaimsCount = 0,
  onNavigate,
}: {
  role?: Role;
  allowedSections?: readonly AdminSection[];
  newOrdersCount?: number;
  newInquiriesCount?: number;
  newInstallmentsCount?: number;
  newRepairsCount?: number;
  newWarrantyClaimsCount?: number;
  onNavigate?: () => void;
}) {
  // While the effective permission set is loading, fall back to the static
  // role defaults so the nav never flashes empty; once loaded, filter by the
  // server-computed set so permission toggles take real effect.
  const items = useMemo(
    () =>
      NAV_ITEMS.filter((item) =>
        allowedSections !== undefined
          ? allowedSections.includes(item.section)
          : hasSectionAccess(role, item.section),
      ),
    [role, allowedSections],
  );
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-2">
      <p className="px-3 pb-2 pt-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground/70">
        الإدارة
      </p>
      {items.map((item) => {
        const badgeCount =
          item.badgeKey === "orders"
            ? newOrdersCount
            : item.badgeKey === "inquiries"
              ? newInquiriesCount
              : item.badgeKey === "installments"
                ? newInstallmentsCount
                : item.badgeKey === "repairs"
                  ? newRepairsCount
                  : item.badgeKey === "warranties"
                    ? newWarrantyClaimsCount
                    : 0;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200",
                isActive
                  ? "bg-brand-grad text-white shadow-brand"
                  : "text-ink/70 hover:bg-brand/8 hover:text-brand-deep",
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className={cn(
                    "size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110",
                    isActive ? "text-gold-soft" : "text-brand/70",
                  )}
                />
                <span className="truncate">{item.label}</span>
                {badgeCount > 0 ? (
                  <span className="bg-brand mr-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white shadow-brand">
                    {badgeCount > 9 ? "9+" : badgeCount}
                  </span>
                ) : (
                  isActive && (
                    <span className="mr-auto size-1.5 rounded-full bg-gold shadow-gold" />
                  )
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
});

function SidebarFooter() {
  return (
    <div className="border-t border-ink/5 p-4">
      <a
        href="/"
        className="flex items-center justify-center gap-2 rounded-xl border border-ink/8 bg-mist px-3 py-2.5 text-sm font-bold text-ink/75 transition-all duration-200 hover:border-brand/30 hover:bg-brand/6 hover:text-brand-deep"
      >
        <Store className="size-4" />
        فتح المتجر
        <ExternalLink className="size-3.5 text-muted-foreground" />
      </a>
    </div>
  );
}

function pageTitle(pathname: string): string {
  const match = NAV_ITEMS.find(
    (item) =>
      (item.end && pathname === item.to) ||
      (!item.end && pathname.startsWith(item.to)),
  );
  return match?.label ?? "لوحة التحكم";
}

function UserMenu() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const initials =
    (user?.name ?? user?.email ?? "م").trim().slice(0, 2).toUpperCase() || "م";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2.5 rounded-full border border-ink/8 bg-white py-1 pl-3 pr-1 shadow-soft transition-all duration-200 hover:border-brand/30 hover:shadow-brand-gold"
          aria-label="قائمة الحساب"
        >
          <Avatar className="size-8 ring-2 ring-gold/40">
            <AvatarImage src={user?.image ?? undefined} alt={user?.name ?? "المشرف"} />
            <AvatarFallback className="bg-brand-grad text-xs font-extrabold text-white">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="hidden text-start sm:block">
            <p className="max-w-[10rem] truncate text-xs font-extrabold text-ink">
              {user?.name ?? "المشرف"}
            </p>
            <p className="max-w-[10rem] truncate text-[11px] text-muted-foreground">
              {user?.email ?? "admin@telbaghdad.com"}
            </p>
          </div>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-display text-sm font-extrabold text-ink">
          حساب المشرف
        </DropdownMenuLabel>
        <div className="px-2 pb-2">
          <Badge
            variant="outline"
            className="rounded-full border-gold/40 bg-gold/10 text-[10px] font-bold text-gold-deep"
          >
            {ROLE_LABELS[user?.role ?? ROLES.USER]}
          </Badge>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="cursor-pointer" onClick={() => navigate("/")}>
          <Store className="size-4" />
          عرض المتجر
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer text-brand" onClick={handleSignOut}>
          <LogOut className="size-4" />
          تسجيل الخروج
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function AdminLayout() {
  const location = useLocation();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const title = pageTitle(location.pathname);
  const newOrdersCount = useNewOrderAlerts();
  const newInquiriesCount = useNewInquiryAlerts();
  const newInstallmentsCount = useNewInstallmentAlerts();
  const newRepairsCount = useNewRepairAlerts();
  const newWarrantyClaimsCount = useNewWarrantyClaimAlerts();
  const effective = useQuery(api.employees.effectiveSections);
  const allowedSections = effective?.sections;

  // A staff member only sees bells for sections they can actually open —
  // this skips the (expensive) stats queries for modules they have no
  // access to, and keeps the header uncluttered for restricted roles.
  const canSee = (section: AdminSection): boolean =>
    allowedSections !== undefined
      ? allowedSections.includes(section)
      : hasSectionAccess(user?.role, section);

  return (
    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
      <div dir="rtl" className="min-h-screen bg-mist text-ink">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 right-0 z-40 hidden w-64 flex-col border-l border-ink/5 bg-white lg:flex">
          <BrandHeader />
          <SidebarNav
            role={user?.role}
            allowedSections={allowedSections}
            newOrdersCount={newOrdersCount}
            newInquiriesCount={newInquiriesCount}
            newInstallmentsCount={newInstallmentsCount}
            newRepairsCount={newRepairsCount}
            newWarrantyClaimsCount={newWarrantyClaimsCount}
          />
          <SidebarFooter />
        </aside>

        {/* Main column */}
        <div className="flex min-h-screen flex-col lg:pr-64">
          <header className="sticky top-0 z-30 border-b border-ink/5 bg-white/85 backdrop-blur-xl">
            <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex items-center gap-3">
                {/* Mobile menu button */}
                <SheetTrigger asChild>
                  <span className="lg:hidden">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="rounded-xl"
                      aria-label="فتح القائمة"
                    >
                      <Menu className="size-5" />
                    </Button>
                  </span>
                </SheetTrigger>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                    {title}
                  </h1>
                  <Badge
                    variant="outline"
                    className="hidden rounded-full border-gold/40 bg-gold/10 text-[10px] font-bold text-gold-deep sm:inline-flex"
                  >
                    خاص بالمشرفين
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                {canSee("warranties") && <NewWarrantyClaimsBell />}
                {canSee("repairs") && <NewRepairsBell />}
                {canSee("installments") && <NewInstallmentsBell />}
                {canSee("inquiries") && <NewInquiriesBell />}
                {canSee("orders") && <NewOrdersBell />}
                <UserMenu />
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10">
            <Outlet />
          </main>

          <footer className="border-t border-ink/5 py-5 text-center text-xs text-muted-foreground">
            لوحة تحكم تل بغداد للتقنيات الحديثة © {new Date().getFullYear()} —
            جميع الحقوق محفوظة
          </footer>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      <SheetContent side="right" className="w-72 gap-0 p-0">
        <SheetTitle className="sr-only">قائمة لوحة التحكم</SheetTitle>
        <div className="flex h-full flex-col">
          <BrandHeader />
          <SidebarNav
            role={user?.role}
            allowedSections={allowedSections}
            newOrdersCount={newOrdersCount}
            newInquiriesCount={newInquiriesCount}
            newInstallmentsCount={newInstallmentsCount}
            newRepairsCount={newRepairsCount}
            newWarrantyClaimsCount={newWarrantyClaimsCount}
            onNavigate={() => setMobileOpen(false)}
          />
          <SidebarFooter />
        </div>
      </SheetContent>
    </Sheet>
  );
}

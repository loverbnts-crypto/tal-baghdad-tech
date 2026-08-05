import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import type {
  WarrantyClaimStatus,
  WarrantyStatus,
} from "@/convex/schema";
import { useAuth } from "@/hooks/use-auth";
import {
  CLAIM_STATUSES,
  CLAIM_STATUS_LABELS,
  claimStatusMeta,
  exportWarrantiesCsv,
  formatWarrantyDate,
  formatWarrantyDateTime,
  printWarrantyCertificate,
  timelineLabel,
  WARRANTY_STATUS_LABELS,
  warrantyDaysRemaining,
  warrantyStatusMeta,
  type WarrantyClaimDoc,
  type WarrantyDoc,
} from "@/lib/warranties-utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDownToLine,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  History,
  Loader2,
  PackageCheck,
  Phone,
  Plus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  ShieldQuestion,
  StickyNote,
  User,
  Users,
  Wrench,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

function StatusBadge({ status }: { status: WarrantyStatus }) {
  const meta = warrantyStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

function ClaimBadge({ status }: { status: WarrantyClaimStatus }) {
  const meta = claimStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

const CLAIM_ACTIONS: {
  value: WarrantyClaimStatus;
  label: string;
  icon: typeof CheckCircle2;
  className: string;
}[] = [
  {
    value: "approved",
    label: "موافقة",
    icon: CheckCircle2,
    className: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
  {
    value: "rejected",
    label: "رفض",
    icon: XCircle,
    className: "bg-brand text-white hover:bg-brand-deep",
  },
  {
    value: "repaired",
    label: "تم الإصلاح",
    icon: Wrench,
    className: "bg-cyan-700 text-white hover:bg-cyan-800",
  },
  {
    value: "replaced",
    label: "استبدال الجهاز",
    icon: PackageCheck,
    className: "bg-violet-600 text-white hover:bg-violet-700",
  },
  {
    value: "closed",
    label: "إغلاق",
    icon: ShieldCheck,
    className: "bg-ink/8 text-ink/75 hover:bg-brand hover:text-white",
  },
];

interface DetailView {
  warranty: WarrantyDoc;
  claims: WarrantyClaimDoc[];
}

export default function AdminWarranties() {
  const { user } = useAuth();
  const isManage = user?.role === "super_admin" || user?.role === "admin";

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState<WarrantyStatus | "all">("all");
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [viewing, setViewing] = useState<DetailView | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  // Serial / notes editors
  const [serialNumber, setSerialNumber] = useState("");
  const [warrantyNotes, setWarrantyNotes] = useState("");
  const [claimNote, setClaimNote] = useState("");

  // New claim form
  const [newClaimIssue, setNewClaimIssue] = useState("");
  const [newClaimAssign, setNewClaimAssign] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const data = useQuery(api.warranties.list, {
    search: debounced || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    brand: brandFilter === "all" ? undefined : brandFilter,
  });
  const stats = useQuery(api.warranties.stats);

  const updateWarrantyInfo = useMutation(api.warranties.updateWarrantyInfo);
  const createClaim = useMutation(api.warranties.createClaim);
  const updateClaimStatus = useMutation(api.warranties.updateClaimStatus);
  const assignClaim = useMutation(api.warranties.assignClaim);

  const warranties = data?.warranties ?? [];
  const staff = data?.staff ?? [];
  const brands = data?.brands ?? [];
  const loading = data === undefined;

  const staffName = (id?: string) => {
    if (!id) return "—";
    return staff.find((s) => s._id === id)?.name ?? "موظف";
  };

  const openDetail = (warranty: WarrantyDoc) => {
    // Load claims for this warranty via the detail query.
    // Simpler: find the claims from the row data is not available, so we
    // refetch through api.warranties.get.
    setViewing({ warranty, claims: [] });
    setSerialNumber(warranty.serialNumber ?? "");
    setWarrantyNotes(warranty.notes ?? "");
    setClaimNote("");
    setNewClaimIssue("");
    setNewClaimAssign("");
  };

  const detail = useQuery(
    api.warranties.get,
    viewing ? { id: viewing.warranty._id as Id<"warranties"> } : "skip",
  );

  // Keep the dialog in sync with the fetched claims.
  useEffect(() => {
    if (detail && viewing && viewing.warranty._id === detail.warranty._id) {
      setViewing({ warranty: detail.warranty, claims: detail.claims });
    }
  }, [detail]); // eslint-disable-line react-hooks/exhaustive-deps

  const patchWarranty = (patch: Partial<WarrantyDoc>) => {
    setViewing((v) => (v ? { ...v, warranty: { ...v.warranty, ...patch } } : v));
  };

  const handleSaveInfo = async () => {
    if (!viewing) return;
    setPendingId(viewing.warranty._id);
    try {
      await updateWarrantyInfo({
        id: viewing.warranty._id,
        serialNumber: serialNumber || undefined,
        notes: warrantyNotes || undefined,
      });
      toast.success("تم حفظ بيانات الضمان");
      patchWarranty({
        serialNumber: serialNumber || undefined,
        notes: warrantyNotes || undefined,
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleCreateClaim = async () => {
    if (!viewing) return;
    if (newClaimIssue.trim().length < 5) {
      toast.error("يرجى وصف المشكلة المبلغ عنها (5 أحرف على الأقل)");
      return;
    }
    setPendingId(viewing.warranty._id);
    try {
      await createClaim({
        warrantyId: viewing.warranty._id,
        issue: newClaimIssue.trim(),
        assignedTo: (newClaimAssign || undefined) as Id<"users"> | undefined,
      });
      toast.success("تم فتح المطالبة");
      setNewClaimIssue("");
      setNewClaimAssign("");
      // Refresh: close & reopen dialog refetch (get query re-runs on demand).
      const id = viewing.warranty._id;
      setViewing(null);
      setTimeout(() => {
        const w = warranties.find((x) => x._id === id);
        if (w) openDetail(w);
      }, 150);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleClaimAction = async (
    claim: WarrantyClaimDoc,
    status: WarrantyClaimStatus,
  ) => {
    setPendingId(claim._id);
    try {
      await updateClaimStatus({
        id: claim._id,
        status,
        repairType: status === "replaced" ? "replace" : status === "repaired" ? "repair" : undefined,
        note: claimNote || undefined,
      });
      toast.success(
        `تم تحديث المطالبة إلى «${CLAIM_STATUS_LABELS[status]}»`,
      );
      setClaimNote("");
      setViewing((v) => {
        if (!v) return v;
        return {
          ...v,
          claims: v.claims.map((c) =>
            c._id === claim._id ? { ...c, status } : c,
          ),
        };
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleAssign = async (claim: WarrantyClaimDoc, assignedTo: string) => {
    setPendingId(claim._id);
    try {
      await assignClaim({
        id: claim._id,
        assignedTo: (assignedTo || undefined) as Id<"users"> | undefined,
      });
      toast.success("تم تحديث المسؤول عن المطالبة");
      const name = assignedTo
        ? staff.find((s) => s._id === assignedTo)?.name
        : undefined;
      setViewing((v) =>
        v
          ? {
              ...v,
              claims: v.claims.map((c) =>
                c._id === claim._id
                  ? {
                      ...c,
                      assignedTo: (assignedTo || undefined) as
                        | Id<"users">
                        | undefined,
                      assignedName: name,
                    }
                  : c,
              ),
            }
          : v,
      );
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const statusTabs: { value: WarrantyStatus | "all"; label: string; count: number }[] = [
    { value: "all", label: "الكل", count: stats?.total ?? 0 },
    { value: "active", label: "ساري", count: stats?.active ?? 0 },
    { value: "expiring_soon", label: "ينتهي قريباً", count: stats?.expiringSoon ?? 0 },
    { value: "expired", label: "منتهي", count: stats?.expired ?? 0 },
    { value: "void", label: "ملغي", count: stats?.voidCount ?? 0 },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <ShieldCheck className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              الضمان الإلكتروني
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {loading
                ? "جارٍ التحميل…"
                : `${warranties.length} شهادة معروضة`}{" "}
              — تُفعَّل تلقائياً عند تسليم الطلبات
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2 rounded-full border-ink/10 text-ink/70 hover:border-brand/30 hover:text-brand-deep"
            disabled={warranties.length === 0}
            onClick={() => exportWarrantiesCsv(warranties)}
          >
            <ArrowDownToLine className="size-4" />
            تصدير Excel
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats?.active ?? "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">ضمان ساري</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-gold/15 text-gold-deep">
              <CalendarClock className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats?.expiringSoon ?? "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">ينتهي قريباً</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-ink/8 text-ink/60">
              <XCircle className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats?.expired ?? "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">منتهي</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sky-600/10 text-sky-700">
              <ClipboardList className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats?.claimsTotal ?? "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">مطالبات</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-cyan-700/10 text-cyan-800">
              <Wrench className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats
                  ? (stats.byClaimStatus?.repaired ?? 0) +
                    (stats.byClaimStatus?.replaced ?? 0)
                  : "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">إصلاحات بالضمان</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <History className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats?.pendingClaims ?? "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">مطالبات معلقة</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + filters */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink/35" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم الضمان، العميل، الهاتف، IMEI، الفاتورة أو المنتج…"
            className="h-11 w-full rounded-2xl border border-ink/10 bg-white pr-11 pl-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {statusTabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all duration-200 ${
                  statusFilter === tab.value
                    ? "bg-brand text-white shadow-brand"
                    : "border border-ink/10 bg-white text-ink/60 hover:border-brand/30 hover:text-brand-deep"
                }`}
              >
                {tab.label}
                <span
                  className={`mr-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                    statusFilter === tab.value
                      ? "bg-white/20 text-white"
                      : "bg-mist text-ink/50"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
          <Select value={brandFilter} onValueChange={setBrandFilter}>
            <SelectTrigger size="sm" className="w-40 rounded-full">
              <SelectValue placeholder="الماركة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الماركات</SelectItem>
              {brands.map((b) => (
                <SelectItem key={b} value={b}>
                  {b}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-ink/5 bg-white py-24">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            جارٍ تحميل شهادات الضمان…
          </div>
        </div>
      ) : warranties.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-white px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
            <ShieldCheck className="size-8 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold text-ink">
              لا توجد شهادات ضمان
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              {statusFilter !== "all" || debounced || brandFilter !== "all"
                ? "لا توجد شهادات مطابقة لبحثك أو الفلتر الحالي."
                : "عندما تُسلَّم الطلبات في صفحة الطلبات، تُنشأ شهادات الضمان هنا تلقائياً."}
            </p>
          </div>
        </div>
      ) : (
        <Card className="overflow-hidden rounded-3xl border-ink/5 bg-white shadow-soft">
          {/* Desktop table */}
          <div className="hidden overflow-x-auto lg:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] font-bold text-muted-foreground">رقم الضمان</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">العميل</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">المنتج</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">تاريخ الشراء</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الانتهاء</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الحالة</TableHead>
                  <TableHead className="text-end text-[11px] font-bold text-muted-foreground">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {warranties.map((w) => (
                  <TableRow key={w._id} className="group transition-colors hover:bg-mist/60">
                    <TableCell className="font-display font-extrabold text-brand-deep">
                      {w.warrantyNumber}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-bold text-ink">{w.customerName}</p>
                      <p dir="ltr" className="mt-0.5 text-right text-xs text-muted-foreground">
                        {w.customerPhone}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="max-w-[12rem] truncate text-sm text-ink/80">
                        {w.productName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {w.brand ?? ""}
                        {w.serialNumber ? ` · ${w.serialNumber}` : ""}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatWarrantyDate(w.purchaseDate)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatWarrantyDate(w.warrantyEndDate)}
                      <p className="text-[10px] text-gold-deep">
                        {warrantyDaysRemaining(w)} يوم متبقي
                      </p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={w.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(w)}
                          aria-label="عرض التفاصيل"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => printWarrantyCertificate(w, [])}
                          aria-label="طباعة الشهادة"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-gold/10 hover:text-gold-deep"
                        >
                          <Printer className="size-4" />
                        </button>
                        <a
                          href={`tel:${w.customerPhone}`}
                          aria-label="اتصال بالعميل"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                        >
                          <Phone className="size-4" />
                        </a>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <div className="divide-y divide-ink/5 lg:hidden">
            {warranties.map((w) => (
              <div key={w._id} className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-brand-deep">
                    {w.warrantyNumber}
                  </span>
                  <StatusBadge status={w.status} />
                </div>
                <p className="mt-1.5 text-sm font-bold text-ink">{w.customerName}</p>
                <p className="mt-1 text-xs text-ink/55">
                  {w.productName}
                  {w.brand ? ` — ${w.brand}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/55">
                  <span>{formatWarrantyDate(w.warrantyStartDate)} ←</span>
                  <span>{formatWarrantyDate(w.warrantyEndDate)}</span>
                  <span className="font-bold text-gold-deep">
                    {warrantyDaysRemaining(w)} يوم
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => openDetail(w)}
                  >
                    <Eye className="size-3.5" />
                    التفاصيل
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => printWarrantyCertificate(w, [])}
                  >
                    <Printer className="size-3.5" />
                    طباعة
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Detail dialog */}
      <Dialog open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        {viewing && (
          <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto rounded-3xl border border-ink/5 bg-white p-0 shadow-lift">
            <div className="border-b border-ink/5 p-6">
              <DialogHeader className="text-start">
                <div className="flex flex-wrap items-center gap-3">
                  <DialogTitle className="font-display text-xl font-extrabold text-ink">
                    {viewing.warranty.warrantyNumber}
                  </DialogTitle>
                  <StatusBadge status={viewing.warranty.status} />
                  {viewing.warranty.brand && (
                    <Badge
                      variant="outline"
                      className="gap-1.5 rounded-full border-gold/40 bg-gold/10 text-[10px] font-bold text-gold-deep"
                    >
                      <PackageCheck className="size-3" />
                      {viewing.warranty.brand}
                    </Badge>
                  )}
                </div>
                <DialogDescription className="text-xs">
                  مفعّل بتاريخ{" "}
                  {formatWarrantyDateTime(viewing.warranty.warrantyStartDate)} · ينتهي{" "}
                  {formatWarrantyDate(viewing.warranty.warrantyEndDate)} · فاتورة{" "}
                  {viewing.warranty.invoiceNumber}
                </DialogDescription>
              </DialogHeader>

              {/* Warranty info editor */}
              {isManage && (
                <div className="mt-4 rounded-2xl border border-ink/5 bg-mist p-4">
                  <p className="mb-2.5 flex items-center gap-2 text-xs font-extrabold text-ink">
                    <BadgeCheck className="size-4 text-brand-deep" />
                    بيانات الشهادة
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      dir="ltr"
                      value={serialNumber}
                      onChange={(e) => setSerialNumber(e.target.value)}
                      placeholder="IMEI / الرقم التسلسلي"
                      className="h-10 rounded-xl border border-ink/10 bg-white px-3.5 text-end text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                    />
                    <input
                      value={warrantyNotes}
                      onChange={(e) => setWarrantyNotes(e.target.value)}
                      placeholder="ملاحظات داخلية…"
                      className="h-10 rounded-xl border border-ink/10 bg-white px-3.5 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={pendingId !== null}
                    className="mt-3 gap-1.5 rounded-full bg-brand text-white hover:bg-brand-deep"
                    onClick={handleSaveInfo}
                  >
                    <Send className="size-3.5" />
                    حفظ البيانات
                  </Button>
                </div>
              )}

              {/* Claims + actions */}
              <div className="mt-4 rounded-2xl border border-ink/5 bg-mist p-4">
                <p className="mb-2.5 flex items-center gap-2 text-xs font-extrabold text-ink">
                  <ClipboardList className="size-4 text-gold-deep" />
                  المطالبات ({viewing.claims.length})
                </p>
                {viewing.claims.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-ink/15 bg-white px-4 py-5 text-center text-xs text-muted-foreground">
                    لا توجد مطالبات على هذا الضمان.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {viewing.claims.map((c) => {
                      const canAct =
                        isManage ||
                        (user?.role === "employee" &&
                          c.assignedTo === (user as { _id?: string })._id);
                      return (
                        <div
                          key={c._id}
                          className="rounded-2xl border border-ink/5 bg-white p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-sm font-extrabold text-brand-deep">
                                {c.claimNumber}
                              </span>
                              <ClaimBadge status={c.status} />
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                              {formatWarrantyDateTime(c._creationTime)}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-ink/75">
                            {c.issue}
                          </p>
                          {c.diagnosis && (
                            <p className="mt-1.5 text-xs text-ink/55">
                              <span className="font-bold text-ink">التشخيص: </span>
                              {c.diagnosis}
                            </p>
                          )}
                          {c.resolution && (
                            <p className="mt-1 text-xs text-ink/55">
                              <span className="font-bold text-ink">المعالجة: </span>
                              {c.resolution}
                            </p>
                          )}
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-ink/10 pt-3">
                            {isManage && (
                              <Select
                                value={c.assignedTo ?? "none"}
                                disabled={pendingId !== null}
                                onValueChange={(v) =>
                                  handleAssign(c, v === "none" ? "" : v)
                                }
                              >
                                <SelectTrigger size="sm" className="w-44 rounded-full">
                                  <SelectValue placeholder="إسناد المطالبة" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">بدون إسناد</SelectItem>
                                  {staff.map((s) => (
                                    <SelectItem key={s._id} value={s._id}>
                                      {s.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                            <input
                              value={claimNote}
                              onChange={(e) => setClaimNote(e.target.value)}
                              placeholder="ملاحظة على المطالبة (اختياري)…"
                              className="h-9 min-w-40 flex-1 rounded-xl border border-ink/10 bg-white px-3 text-xs text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40"
                            />
                            {canAct &&
                              CLAIM_ACTIONS.filter((a) => a.value !== c.status)
                                .slice(0, 4)
                                .map((a) => (
                                  <Button
                                    key={a.value}
                                    type="button"
                                    size="sm"
                                    disabled={pendingId !== null}
                                    className={`gap-1.5 rounded-full text-[11px] ${a.className}`}
                                    onClick={() =>
                                      handleClaimAction(c, a.value)
                                    }
                                  >
                                    <a.icon className="size-3.5" />
                                    {a.label}
                                  </Button>
                                ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* New claim */}
                {isManage && (
                  <div className="mt-4 border-t border-dashed border-ink/15 pt-4">
                    <p className="mb-2 flex items-center gap-2 text-xs font-extrabold text-ink">
                      <Plus className="size-3.5 text-brand" />
                      فتح مطالبة جديدة
                    </p>
                    <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                      <input
                        value={newClaimIssue}
                        onChange={(e) => setNewClaimIssue(e.target.value)}
                        placeholder="وصف المشكلة التي أبلغ عنها العميل…"
                        className="h-10 rounded-xl border border-ink/10 bg-white px-3.5 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                      />
                      <Select
                        value={newClaimAssign}
                        onValueChange={setNewClaimAssign}
                      >
                        <SelectTrigger size="sm" className="w-40 rounded-full">
                          <SelectValue placeholder="إسناد (اختياري)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">بدون إسناد</SelectItem>
                          {staff.map((s) => (
                            <SelectItem key={s._id} value={s._id}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        size="sm"
                        disabled={pendingId !== null}
                        className="gap-1.5 rounded-full bg-brand text-white hover:bg-brand-deep"
                        onClick={handleCreateClaim}
                      >
                        <Plus className="size-3.5" />
                        فتح المطالبة
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid gap-5 p-6 lg:grid-cols-2">
              {/* Warranty info */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <ShieldCheck className="size-4 text-brand-deep" />
                  معلومات الضمان
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">رقم الشهادة</dt>
                    <dd className="font-bold text-ink">{viewing.warranty.warrantyNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">رقم الفاتورة</dt>
                    <dd className="font-bold text-ink">{viewing.warranty.invoiceNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">المدة</dt>
                    <dd className="font-bold text-ink">{viewing.warranty.warrantyMonths} شهر</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">تاريخ الشراء</dt>
                    <dd className="font-bold text-ink">{formatWarrantyDate(viewing.warranty.purchaseDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">بداية الضمان</dt>
                    <dd className="font-bold text-ink">{formatWarrantyDate(viewing.warranty.warrantyStartDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">نهاية الضمان</dt>
                    <dd className="font-bold text-ink">{formatWarrantyDate(viewing.warranty.warrantyEndDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الأيام المتبقية</dt>
                    <dd className="font-display font-black text-gold-deep">
                      {warrantyDaysRemaining(viewing.warranty)} يوم
                    </dd>
                  </div>
                </dl>
                {viewing.warranty.terms && (
                  <div className="mt-4 rounded-xl border border-gold/25 bg-gold/6 p-4 text-[12px] leading-relaxed text-ink/65">
                    <span className="font-extrabold text-ink">الشروط: </span>
                    {viewing.warranty.terms}
                  </div>
                )}
              </div>

              {/* Customer */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <User className="size-4 text-brand-deep" />
                  بيانات العميل
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الاسم</dt>
                    <dd className="font-bold text-ink">{viewing.warranty.customerName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الهاتف</dt>
                    <dd dir="ltr" className="font-bold text-ink">{viewing.warranty.customerPhone}</dd>
                  </div>
                </dl>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${viewing.warranty.customerPhone}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white py-2 text-xs font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
                  >
                    <Phone className="size-3.5" />
                    اتصال
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => printWarrantyCertificate(viewing.warranty, viewing.claims)}
                  >
                    <Printer className="size-3.5" />
                    طباعة الشهادة
                  </Button>
                </div>
              </div>

              {/* Product */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <PackageCheck className="size-4 text-gold-deep" />
                  معلومات المنتج
                </p>
                <div className="flex items-start gap-4">
                  {viewing.warranty.productImage && (
                    <img
                      src={viewing.warranty.productImage}
                      alt={viewing.warranty.productName}
                      className="size-20 shrink-0 rounded-2xl border border-ink/5 bg-white object-cover"
                    />
                  )}
                  <dl className="min-w-0 flex-1 space-y-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">المنتج</dt>
                      <dd className="max-w-[60%] text-end font-bold text-ink">
                        {viewing.warranty.productName}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">الماركة</dt>
                      <dd className="font-bold text-ink">{viewing.warranty.brand || "—"}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">IMEI / سيريل</dt>
                      <dd dir="ltr" className="font-bold text-ink">
                        {viewing.warranty.serialNumber || "—"}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Timeline */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <History className="size-4 text-gold-deep" />
                  مسار الضمان
                </p>
                {(viewing.warranty.timeline ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا يوجد سجل بعد.</p>
                ) : (
                  <div>
                    {[...(viewing.warranty.timeline ?? [])]
                      .reverse()
                      .map((e, i, arr) => (
                        <div key={e.at + e.status} className="relative flex gap-3 pb-4 last:pb-0">
                          {i < arr.length - 1 && (
                            <span className="absolute top-5 right-[7px] bottom-0 w-px bg-ink/10" />
                          )}
                          <span className="mt-1.5 size-3.5 shrink-0 rounded-full bg-brand-gold-grad ring-4 ring-white" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-extrabold text-ink">
                              {timelineLabel(e.status)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {formatWarrantyDateTime(e.at)}
                              {e.byName ? ` — ${e.byName}` : ""}
                            </p>
                            {e.note && (
                              <p className="mt-0.5 text-[11px] text-ink/55">{e.note}</p>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5 lg:col-span-2">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <StickyNote className="size-4 text-gold-deep" />
                  الملاحظات الداخلية
                </p>
                {viewing.warranty.notes ? (
                  <p className="rounded-xl border border-ink/5 bg-white px-4 py-3 text-sm text-ink/70">
                    {viewing.warranty.notes}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    لا توجد ملاحظات داخلية — أضفها من حقل «بيانات الشهادة» أعلاه.
                  </p>
                )}
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

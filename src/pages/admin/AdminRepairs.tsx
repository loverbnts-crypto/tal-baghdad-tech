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
import type { RepairStatus } from "@/convex/schema";
import { useAuth } from "@/hooks/use-auth";
import {
  deviceTypeLabel,
  exportRepairsCsv,
  formatIQD,
  formatRepairDateTime,
  formatRepairDuration,
  printRepairDocument,
  REPAIR_STATUSES,
  REPAIR_STATUS_LABELS,
  repairStatusMeta,
  waRepairLink,
} from "@/lib/repairs-utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDownToLine,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  Gauge,
  Hammer,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Plus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  StickyNote,
  Trash2,
  User,
  Users,
  Wallet,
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

type RepairDoc = Doc<"repairRequests">;

function StatusBadge({ status }: { status: RepairStatus }) {
  const meta = repairStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

const QUICK_STATUS_ACTIONS: { value: RepairStatus; label: string; icon: typeof CheckCircle2 }[] = [
  { value: "waiting_inspection", label: "بدء الفحص", icon: ClipboardList },
  { value: "inspection_complete", label: "اكتمل الفحص", icon: CheckCircle2 },
  { value: "waiting_approval", label: "بانتظار الموافقة", icon: MessageCircle },
  { value: "waiting_parts", label: "بانتظار القطع", icon: PackageCheck },
  { value: "under_repair", label: "قيد الإصلاح", icon: Wrench },
  { value: "quality_check", label: "فحص الجودة", icon: ShieldCheck },
  { value: "ready_pickup", label: "جاهز للاستلام", icon: PackageCheck },
  { value: "delivered", label: "تسليم", icon: CheckCircle2 },
  { value: "cancelled", label: "إلغاء", icon: XCircle },
];

interface PartRow {
  name: string;
  quantity: string;
  unitPrice: string;
}

export default function AdminRepairs() {
  const { user } = useAuth();
  const isEmployee = user?.role === "employee";
  const isManage = user?.role === "super_admin" || user?.role === "admin";

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState<RepairStatus | "all">("all");
  const [deviceFilter, setDeviceFilter] = useState<string>("all");
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [techFilter, setTechFilter] = useState<string>("all");
  const [showReports, setShowReports] = useState(false);
  const [viewing, setViewing] = useState<RepairDoc | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  // Cost editor state (keyed to the opened repair)
  const [parts, setParts] = useState<PartRow[]>([]);
  const [laborCost, setLaborCost] = useState("0");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [finalCost, setFinalCost] = useState("");
  const [statusNote, setStatusNote] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const data = useQuery(api.repairs.list, {
    search: debounced || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    deviceType: deviceFilter === "all" ? undefined : deviceFilter,
    brand: brandFilter === "all" ? undefined : brandFilter,
    technicianId: techFilter === "all" ? undefined : (techFilter as Id<"users">),
  });
  const stats = useQuery(api.repairs.stats);
  const reports = useQuery(api.repairs.reports);

  const updateStatus = useMutation(api.repairs.updateStatus);
  const assignTechnician = useMutation(api.repairs.assignTechnician);
  const updateNotes = useMutation(api.repairs.updateNotes);
  const updateCost = useMutation(api.repairs.updateCost);
  const setFinalCostM = useMutation(api.repairs.setFinalCost);

  const repairs = data?.repairs ?? [];
  const staff = data?.staff ?? [];
  const brands = data?.brands ?? [];
  const deviceTypes = data?.deviceTypes ?? [];
  const loading = data === undefined;

  const countOf = (s: RepairStatus) => stats?.byStatus?.[s] ?? 0;

  const staffName = (id?: string) => {
    if (!id) return "—";
    return staff.find((s) => s._id === id)?.name ?? "فني";
  };

  const openDetail = (repair: RepairDoc) => {
    setViewing(repair);
    setParts(
      (repair.partsUsed ?? []).map((p) => ({
        name: p.name,
        quantity: String(p.quantity),
        unitPrice: String(p.unitPrice),
      })),
    );
    setLaborCost(String(0));
    setEstimatedCost(repair.estimatedCost != null ? String(repair.estimatedCost) : "");
    setFinalCost(repair.finalCost != null ? String(repair.finalCost) : "");
    setStatusNote("");
  };

  const patchViewing = (patch: Partial<RepairDoc>) => {
    setViewing((v) => (v ? { ...v, ...patch } : v));
  };

  const handleStatus = async (id: Id<"repairRequests">, status: RepairStatus, note?: string) => {
    setPendingId(id);
    try {
      await updateStatus({ id, status, note });
      toast.success(`تم تحديث الحالة إلى «${REPAIR_STATUS_LABELS[status]}»`);
      patchViewing({ status, completedAt: status === "delivered" ? Date.now() : viewing?.completedAt });
      setStatusNote("");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleAssign = async (id: Id<"repairRequests">, technicianId: string) => {
    setPendingId(id);
    try {
      await assignTechnician({
        id,
        technicianId: (technicianId || undefined) as Id<"users"> | undefined,
      });
      toast.success("تم تحديث الفني المسؤول");
      const name = staff.find((s) => s._id === technicianId)?.name;
      patchViewing({
        technicianId: (technicianId || undefined) as Id<"users"> | undefined,
        technicianName: name,
        assignedAt: Date.now(),
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleNotes = async (
    id: Id<"repairRequests">,
    technicianNotes: string,
    internalNotes: string,
  ) => {
    setPendingId(id);
    try {
      await updateNotes({ id, technicianNotes: technicianNotes || undefined, internalNotes: internalNotes || undefined });
      toast.success("تم حفظ الملاحظات");
      patchViewing({ technicianNotes: technicianNotes || undefined, internalNotes: internalNotes || undefined });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleSaveCost = async (id: Id<"repairRequests">) => {
    setPendingId(id);
    try {
      await updateCost({
        id,
        partsUsed: parts
          .filter((p) => p.name.trim() && Number(p.quantity) > 0)
          .map((p) => ({
            name: p.name.trim(),
            quantity: Math.floor(Number(p.quantity) || 0),
            unitPrice: Number(p.unitPrice) || 0,
          })),
        laborCost: Number(laborCost) || 0,
        estimatedCost: estimatedCost ? Number(estimatedCost) : undefined,
      });
      toast.success("تم حفظ تفاصيل التكلفة");
      setViewing((v) => (v ? { ...v, partsUsed: [...parts.map((p) => ({ name: p.name, quantity: Number(p.quantity), unitPrice: Number(p.unitPrice) }))], estimatedCost: Number(estimatedCost) || 0 } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleFinalCost = async (id: Id<"repairRequests">) => {
    const value = Number(finalCost);
    if (!(value >= 0)) {
      toast.error("يرجى إدخال مبلغ صحيح");
      return;
    }
    setPendingId(id);
    try {
      await setFinalCostM({ id, finalCost: value });
      toast.success("تم حفظ التكلفة النهائية (الفاتورة)");
      patchViewing({ finalCost: value });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const statusTabs: { value: RepairStatus | "all"; label: string; count: number }[] = [
    { value: "all", label: "الكل", count: stats?.total ?? 0 },
    ...REPAIR_STATUSES.map((s) => ({
      value: s.value,
      label: s.label,
      count: countOf(s.value),
    })),
  ];

  /* ------------------------------- render ------------------------------- */
  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <Wrench className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              الصيانة والإصلاح
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {loading ? "جارٍ التحميل…" : `${repairs.length} طلب معروض`}
              {isEmployee && " — الموظف يرى الطلبات المسندة إليه فقط"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2 rounded-full border-ink/10 text-ink/70 hover:border-brand/30 hover:text-brand-deep"
            onClick={() => setShowReports((s) => !s)}
          >
            <BarChart3 className="size-4" />
            التقارير
          </Button>
          <Button
            type="button"
            variant="outline"
            className="gap-2 rounded-full border-ink/10 text-ink/70 hover:border-brand/30 hover:text-brand-deep"
            disabled={repairs.length === 0}
            onClick={() => exportRepairsCsv(repairs)}
          >
            <ArrowDownToLine className="size-4" />
            تصدير Excel
          </Button>
        </div>
      </div>

      {/* Reports */}
      {showReports && reports && (
        <div className="grid gap-4 rounded-3xl border border-ink/5 bg-white p-6 shadow-soft sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-2xl border-ink/5 bg-gradient-to-br from-gold/10 to-transparent">
            <CardContent className="p-5">
              <p className="flex items-center gap-2 text-xs font-bold text-gold-deep">
                <Wallet className="size-4" />
                إيرادات الصيانة
              </p>
              <p className="font-display mt-2 text-2xl font-black text-ink">{formatIQD(reports.revenue)}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-ink/5">
            <CardContent className="p-5">
              <p className="flex items-center gap-2 text-xs font-bold text-ink/55">
                <Gauge className="size-4 text-brand-deep" />
                متوسط مدة الإصلاح
              </p>
              <p className="font-display mt-2 text-2xl font-black text-ink">
                {reports.averageRepairDays > 0
                  ? `${reports.averageRepairDays.toFixed(1)} يوم`
                  : "—"}
              </p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-ink/5 sm:col-span-2">
            <CardContent className="p-5">
              <p className="mb-3 flex items-center gap-2 text-xs font-bold text-ink/55">
                <Hammer className="size-4 text-gold-deep" />
                أكثر الماركات إصلاحاً
              </p>
              <div className="flex flex-wrap gap-2">
                {reports.topBrands.length === 0 && (
                  <span className="text-xs text-muted-foreground">لا بيانات بعد.</span>
                )}
                {reports.topBrands.map((b) => (
                  <span key={b.brand} className="rounded-full bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand-deep">
                    {b.brand} · {b.count}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-ink/5 sm:col-span-2">
            <CardContent className="p-5">
              <p className="mb-3 flex items-center gap-2 text-xs font-bold text-ink/55">
                <ClipboardList className="size-4 text-brand-deep" />
                أكثر المشاكل شيوعاً
              </p>
              <div className="flex flex-wrap gap-2">
                {reports.topProblems.length === 0 && (
                  <span className="text-xs text-muted-foreground">لا بيانات بعد.</span>
                )}
                {reports.topProblems.map((p) => (
                  <span key={p.category} className="rounded-full bg-gold/12 px-3 py-1.5 text-xs font-bold text-gold-deep">
                    {p.category} · {p.count}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-ink/5 sm:col-span-2 lg:col-span-4">
            <CardContent className="p-5">
              <p className="mb-3 flex items-center gap-2 text-xs font-bold text-ink/55">
                <Users className="size-4 text-gold-deep" />
                أداء الفنيين
              </p>
              {reports.technicianPerformance.length === 0 ? (
                <p className="text-xs text-muted-foreground">لا بيانات بعد.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {reports.technicianPerformance.map((t) => (
                    <div key={t.id} className="rounded-2xl border border-ink/5 bg-mist p-4">
                      <p className="truncate text-sm font-extrabold text-ink">{t.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{t.count} طلب</p>
                      <p className="mt-1 text-xs font-bold text-brand-deep">{formatIQD(t.revenue)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Stats chips */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Wrench className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">{stats?.total ?? "–"}</p>
              <p className="text-[11px] text-muted-foreground">الإجمالي</p>
            </div>
          </CardContent>
        </Card>
        {REPAIR_STATUSES.map((s) => (
          <Card key={s.value} className="rounded-2xl border-ink/5 bg-white shadow-soft">
            <CardContent className="flex items-center gap-3 p-4">
              <span className={`flex size-10 items-center justify-center rounded-xl ${s.badge}`}>
                <span className={`size-2.5 rounded-full ${s.dot}`} />
              </span>
              <div>
                <p className="font-display text-xl font-black text-ink">{countOf(s.value)}</p>
                <p className="max-w-16 truncate text-[10.5px] text-muted-foreground">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search + filters */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink/35" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم الطلب، الاسم، الهاتف، الجهاز، الماركة أو IMEI…"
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
                    statusFilter === tab.value ? "bg-white/20 text-white" : "bg-mist text-ink/50"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={deviceFilter} onValueChange={setDeviceFilter}>
              <SelectTrigger size="sm" className="w-36 rounded-full">
                <SelectValue placeholder="نوع الجهاز" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الأنواع</SelectItem>
                {deviceTypes.map((d) => (
                  <SelectItem key={d} value={d}>{deviceTypeLabel(d)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={brandFilter} onValueChange={setBrandFilter}>
              <SelectTrigger size="sm" className="w-36 rounded-full">
                <SelectValue placeholder="الماركة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الماركات</SelectItem>
                {brands.map((b) => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!isEmployee && (
              <Select value={techFilter} onValueChange={setTechFilter}>
                <SelectTrigger size="sm" className="w-40 rounded-full">
                  <SelectValue placeholder="الفني" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الفنيين</SelectItem>
                  {staff.map((s) => (
                    <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-ink/5 bg-white py-24">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            جارٍ تحميل طلبات الصيانة…
          </div>
        </div>
      ) : repairs.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-white px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
            <Wrench className="size-8 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold text-ink">لا توجد طلبات صيانة</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              {statusFilter !== "all" || debounced || deviceFilter !== "all" || brandFilter !== "all" || techFilter !== "all"
                ? "لا توجد طلبات مطابقة لبحثك أو الفلتر الحالي."
                : "عندما يقدم العملاء طلبات من صفحة الصيانة، ستظهر هنا تلقائياً."}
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
                  <TableHead className="text-[11px] font-bold text-muted-foreground">رقم الطلب</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">العميل</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الجهاز</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">المشكلة</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الفني</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الحالة</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">التكلفة</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">التاريخ</TableHead>
                  <TableHead className="text-end text-[11px] font-bold text-muted-foreground">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {repairs.map((repair) => (
                  <TableRow key={repair._id} className="group transition-colors hover:bg-mist/60">
                    <TableCell className="font-display font-extrabold text-brand-deep">
                      {repair.requestNumber}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-bold text-ink">{repair.customer.fullName}</p>
                      <p dir="ltr" className="mt-0.5 text-right text-xs text-muted-foreground">
                        {repair.customer.phone}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="max-w-[11rem] truncate text-sm text-ink/80">
                        {deviceTypeLabel(repair.device.type)} — {repair.device.brand}
                      </p>
                      <p className="mt-0.5 max-w-[11rem] truncate text-[11px] text-muted-foreground">
                        {repair.device.model}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="max-w-[9rem] truncate text-xs text-ink/60">{repair.problem.category}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-ink/60">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="size-3.5 text-ink/35" />
                        {repair.technicianName ?? staffName(repair.technicianId)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={repair.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-ink/60">
                      {repair.finalCost != null ? (
                        <span className="font-bold text-brand-deep">{formatIQD(repair.finalCost)}</span>
                      ) : repair.estimatedCost != null ? (
                        formatIQD(repair.estimatedCost)
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatRepairDateTime(repair._creationTime)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(repair)}
                          aria-label="عرض التفاصيل"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => printRepairDocument(repair, "invoice")}
                          aria-label="طباعة الفاتورة"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-gold/10 hover:text-gold-deep"
                        >
                          <Printer className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => window.open(waRepairLink(repair), "_blank")}
                          aria-label="تواصل عبر واتساب"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-[#25d366]/10 hover:text-[#25d366]"
                        >
                          <MessageCircle className="size-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <div className="divide-y divide-ink/5 lg:hidden">
            {repairs.map((repair) => (
              <div key={repair._id} className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-brand-deep">
                    {repair.requestNumber}
                  </span>
                  <StatusBadge status={repair.status} />
                </div>
                <p className="mt-1.5 text-sm font-bold text-ink">{repair.customer.fullName}</p>
                <p dir="ltr" className="mt-0.5 text-end text-xs text-muted-foreground">
                  {repair.customer.phone}
                </p>
                <p className="mt-2 text-xs text-ink/55">
                  {deviceTypeLabel(repair.device.type)} — {repair.device.brand} {repair.device.model}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/55">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" />
                    {repair.customer.governorate}
                  </span>
                  <span>{formatRepairDateTime(repair._creationTime)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3" />
                    {repair.technicianName ?? staffName(repair.technicianId)}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => openDetail(repair)}
                  >
                    <Eye className="size-3.5" />
                    التفاصيل
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => printRepairDocument(repair, "invoice")}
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
          <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto rounded-3xl border border-ink/5 bg-white p-0 shadow-lift">
            <div className="border-b border-ink/5 p-6">
              <DialogHeader className="text-start">
                <div className="flex flex-wrap items-center gap-3">
                  <DialogTitle className="font-display text-xl font-extrabold text-ink">
                    طلب {viewing.requestNumber}
                  </DialogTitle>
                  <StatusBadge status={viewing.status} />
                  {viewing.technicianName && (
                    <Badge variant="outline" className="gap-1.5 rounded-full border-gold/40 bg-gold/10 text-[10px] font-bold text-gold-deep">
                      <Users className="size-3" />
                      {viewing.technicianName}
                    </Badge>
                  )}
                </div>
                <DialogDescription className="text-xs">
                  استلمنا الجهاز: {formatRepairDateTime(viewing._creationTime)}
                  {viewing.completedAt && ` · تم التسليم: ${formatRepairDateTime(viewing.completedAt)}`}
                  {viewing.assignedAt && viewing.completedAt && (
                    <span className="mr-2 rounded-full bg-emerald-600/10 px-2 py-0.5 font-bold text-emerald-700">
                      المدة: {formatRepairDuration(viewing.assignedAt, viewing.completedAt)}
                    </span>
                  )}
                </DialogDescription>
              </DialogHeader>

              {/* Status workflow */}
              {isManage && (
                <div className="mt-4 rounded-2xl border border-ink/5 bg-mist p-4">
                  <p className="mb-2.5 flex items-center gap-2 text-xs font-extrabold text-ink">
                    <CalendarClock className="size-4 text-brand-deep" />
                    تحديث الحالة — كل تغيير يُسجل بالتوقيت واسم الموظف
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_STATUS_ACTIONS.map((action) => (
                      <Button
                        key={action.value}
                        type="button"
                        size="sm"
                        disabled={pendingId !== null || viewing.status === action.value}
                        variant={action.value === "cancelled" ? "outline" : "default"}
                        className={`gap-1.5 rounded-full text-[11px] ${
                          action.value === "delivered"
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : action.value === "cancelled"
                              ? "border-ink/15 text-ink/70 hover:border-brand/40 hover:text-brand"
                              : action.value === "waiting_parts"
                                ? "bg-orange-600 text-white hover:bg-orange-700"
                                : "bg-ink/8 text-ink/80 hover:bg-brand hover:text-white"
                        }`}
                        onClick={() => handleStatus(viewing._id, action.value)}
                      >
                        <action.icon className="size-3.5" />
                        {action.label}
                      </Button>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="ملاحظة تظهر للعميل في سجل التتبع (اختياري)…"
                      className="h-10 flex-1 rounded-xl border border-ink/10 bg-white px-3.5 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                    />
                    <Select
                      value={viewing.status}
                      disabled={pendingId !== null}
                      onValueChange={(v) => handleStatus(viewing._id, v as RepairStatus, statusNote || undefined)}
                    >
                      <SelectTrigger size="sm" className="w-full rounded-full sm:w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {REPAIR_STATUSES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Print + assign */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5 rounded-full border-ink/10 text-xs"
                  onClick={() => printRepairDocument(viewing, "invoice")}
                >
                  <Printer className="size-3.5" />
                  فاتورة
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5 rounded-full border-ink/10 text-xs"
                  onClick={() => printRepairDocument(viewing, "receipt")}
                >
                  <FileText className="size-3.5" />
                  إيصال استلام
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5 rounded-full border-ink/10 text-xs"
                  onClick={() => printRepairDocument(viewing, "pickup")}
                >
                  <PackageCheck className="size-3.5" />
                  إيصال تسليم
                </Button>
                {isManage && (
                  <Select
                    value={viewing.technicianId ?? "none"}
                    disabled={pendingId !== null}
                    onValueChange={(v) => handleAssign(viewing._id, v === "none" ? "" : v)}
                  >
                    <SelectTrigger size="sm" className="w-48 rounded-full">
                      <SelectValue placeholder="إسناد الفني" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">بدون فني</SelectItem>
                      {staff.map((s) => (
                        <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            <div className="grid gap-5 p-6 sm:grid-cols-2">
              {/* Customer */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <User className="size-4 text-brand-deep" />
                  بيانات العميل
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الاسم</dt>
                    <dd className="font-bold text-ink">{viewing.customer.fullName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الهاتف</dt>
                    <dd dir="ltr" className="font-bold text-ink">{viewing.customer.phone}</dd>
                  </div>
                  {viewing.customer.altPhone && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">هاتف بديل</dt>
                      <dd dir="ltr" className="font-bold text-ink">{viewing.customer.altPhone}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">المحافظة</dt>
                    <dd className="font-bold text-ink">{viewing.customer.governorate}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">المدينة</dt>
                    <dd className="font-bold text-ink">{viewing.customer.city}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">العنوان</dt>
                    <dd className="max-w-[55%] text-end font-bold text-ink">{viewing.customer.address}</dd>
                  </div>
                </dl>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${viewing.customer.phone}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white py-2 text-xs font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
                  >
                    <Phone className="size-3.5" />
                    اتصال
                  </a>
                  <a
                    href={waRepairLink(viewing)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#25d366]/30 bg-[#25d366]/5 py-2 text-xs font-bold text-[#1da851] transition-colors hover:bg-[#25d366]/15"
                  >
                    <MessageCircle className="size-3.5" />
                    واتساب
                  </a>
                </div>
                {(viewing.customer.preferredContact || viewing.customer.preferredPickup || viewing.customer.preferredDate) && (
                  <div className="mt-3 space-y-1 text-[11px] text-ink/55">
                    {viewing.customer.preferredContact && <p>التواصل المفضل: {viewing.customer.preferredContact}</p>}
                    {viewing.customer.preferredPickup && <p>طريقة التسليم: {viewing.customer.preferredPickup}</p>}
                    {viewing.customer.preferredDate && <p>التاريخ المفضل: {viewing.customer.preferredDate}</p>}
                  </div>
                )}
              </div>

              {/* Device */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <Smartphone className="size-4 text-gold-deep" />
                  بيانات الجهاز
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">النوع</dt>
                    <dd className="font-bold text-ink">{deviceTypeLabel(viewing.device.type)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الماركة / الموديل</dt>
                    <dd className="font-bold text-ink">{viewing.device.brand} {viewing.device.model}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">اللون</dt>
                    <dd className="font-bold text-ink">{viewing.device.color || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">IMEI / سيريل</dt>
                    <dd dir="ltr" className="font-bold text-ink">{viewing.device.imei || viewing.device.serial || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الضمان</dt>
                    <dd className="font-bold text-ink">{viewing.device.warrantyStatus || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">تاريخ الشراء</dt>
                    <dd className="font-bold text-ink">{viewing.device.purchaseDate || "—"}</dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Problem */}
            <div className="px-6 pb-2">
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-2 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <ClipboardList className="size-4 text-brand-deep" />
                  المشكلة المبلغ عنها
                </p>
                <span className="inline-flex items-center rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand-deep">
                  {viewing.problem.category}
                </span>
                <p className="mt-3 text-sm leading-relaxed text-ink/70">{viewing.problem.description}</p>
                {(viewing.problem.accessories ?? []).length > 0 && (
                  <p className="mt-3 text-xs text-ink/50">
                    الإكسسوارات المستلمة: {(viewing.problem.accessories ?? []).join("، ")}
                  </p>
                )}
                {viewing.notes && (
                  <p className="mt-3 rounded-xl border border-ink/5 bg-white px-4 py-3 text-xs text-ink/60">
                    <span className="font-bold text-ink">ملاحظات العميل: </span>
                    {viewing.notes}
                  </p>
                )}
              </div>
            </div>

            {/* Images */}
            <div className="px-6 pb-2">
              <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                <ImageIcon className="size-4 text-gold-deep" />
                الصور المرفقة
                <span className="mr-auto rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-bold text-brand-deep">
                  {(viewing.images ?? []).length}
                </span>
              </p>
              {(viewing.images ?? []).length === 0 ? (
                <p className="rounded-2xl border border-dashed border-ink/15 bg-mist px-4 py-6 text-center text-xs text-muted-foreground">
                  لم يرفق العميل أي صور مع هذا الطلب.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                  {(viewing.images ?? []).map((img, i) => (
                    <a
                      key={img.storageId}
                      href={img.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative overflow-hidden rounded-2xl border border-ink/5"
                    >
                      <img
                        src={img.url}
                        alt={img.name}
                        loading="lazy"
                        className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-ink/70 px-2 py-1 text-[9.5px] font-bold text-white backdrop-blur">
                        {img.type === "device" ? "الجهاز" : img.type === "damage" ? "التلف" : "الفاتورة"}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Cost editor */}
            <div className="px-6 pb-2">
              <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                <Wallet className="size-4 text-brand-deep" />
                التكلفة والقطع المستخدمة
              </p>
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                {isManage ? (
                  <>
                    {/* Parts editor */}
                    <div className="space-y-2">
                      {parts.map((part, i) => (
                        <div key={i} className="grid grid-cols-12 gap-2">
                          <input
                            value={part.name}
                            onChange={(e) => setParts((arr) => arr.map((p, idx) => (idx === i ? { ...p, name: e.target.value } : p)))}
                            placeholder="اسم القطعة"
                            className="col-span-5 h-10 rounded-xl border border-ink/10 bg-white px-3 text-sm text-ink outline-none placeholder:text-ink/35 focus:border-brand/40"
                          />
                          <input
                            value={part.quantity}
                            onChange={(e) => setParts((arr) => arr.map((p, idx) => (idx === i ? { ...p, quantity: e.target.value } : p)))}
                            placeholder="كمية"
                            inputMode="numeric"
                            className="col-span-2 h-10 rounded-xl border border-ink/10 bg-white px-2 text-center text-sm text-ink outline-none placeholder:text-ink/35 focus:border-brand/40"
                          />
                          <input
                            value={part.unitPrice}
                            onChange={(e) => setParts((arr) => arr.map((p, idx) => (idx === i ? { ...p, unitPrice: e.target.value } : p)))}
                            placeholder="السعر"
                            inputMode="numeric"
                            className="col-span-4 h-10 rounded-xl border border-ink/10 bg-white px-2 text-end text-sm text-ink outline-none placeholder:text-ink/35 focus:border-brand/40"
                          />
                          <button
                            type="button"
                            onClick={() => setParts((arr) => arr.filter((_, idx) => idx !== i))}
                            aria-label="حذف القطعة"
                            className="col-span-1 flex h-10 items-center justify-center rounded-xl text-ink/40 transition-colors hover:bg-brand/10 hover:text-brand"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-1.5 rounded-full border-ink/10 text-xs"
                        onClick={() => setParts((arr) => [...arr, { name: "", quantity: "1", unitPrice: "" }])}
                      >
                        <Plus className="size-3.5" />
                        إضافة قطعة
                      </Button>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-bold text-ink/55">أجر الصيانة</label>
                        <input
                          value={laborCost}
                          onChange={(e) => setLaborCost(e.target.value)}
                          inputMode="numeric"
                          placeholder="0"
                          className="h-10 w-28 rounded-xl border border-ink/10 bg-white px-3 text-end text-sm text-ink outline-none placeholder:text-ink/35 focus:border-brand/40"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-bold text-ink/55">التكلفة التقديرية</label>
                        <input
                          value={estimatedCost}
                          onChange={(e) => setEstimatedCost(e.target.value)}
                          inputMode="numeric"
                          placeholder="تُحسب تلقائياً"
                          className="h-10 w-32 rounded-xl border border-ink/10 bg-white px-3 text-end text-sm text-ink outline-none placeholder:text-ink/35 focus:border-brand/40"
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={pendingId !== null}
                        className="gap-1.5 rounded-full bg-brand text-white hover:bg-brand-deep"
                        onClick={() => handleSaveCost(viewing._id)}
                      >
                        <Send className="size-3.5" />
                        حفظ التكلفة
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">عرض التكلفة للموظف (للقراءة فقط).</p>
                )}

                {/* Read-only breakdown */}
                {(viewing.costBreakdown ?? []).length > 0 && (
                  <div className="mt-4 rounded-2xl border border-gold/25 bg-gold/6 p-4">
                    {viewing.costBreakdown?.map((c, i) => (
                      <div key={i} className="flex items-center justify-between py-1 text-sm">
                        <span className="text-ink/65">{c.label}</span>
                        <span className="font-bold text-ink">{formatIQD(c.amount)}</span>
                      </div>
                    ))}
                    {viewing.estimatedCost != null && (
                      <div className="mt-1 flex items-center justify-between border-t border-dashed border-gold/30 pt-2 text-sm">
                        <span className="font-display font-extrabold text-ink">التكلفة التقديرية</span>
                        <span className="font-display font-black text-gold-deep">{formatIQD(viewing.estimatedCost)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Final cost */}
                {isManage ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-ink/10 pt-4">
                    <label className="text-[11px] font-bold text-ink/55">التكلفة النهائية (فاتورة)</label>
                    <input
                      value={finalCost}
                      onChange={(e) => setFinalCost(e.target.value)}
                      inputMode="numeric"
                      placeholder={viewing.estimatedCost != null ? String(viewing.estimatedCost) : "مبلغ الفاتورة النهائية"}
                      className="h-10 w-40 rounded-xl border border-ink/10 bg-white px-3 text-end text-sm font-bold text-ink outline-none placeholder:text-ink/35 focus:border-brand/40"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant={viewing.finalCost != null ? "default" : "outline"}
                      disabled={pendingId !== null}
                      className={`gap-1.5 rounded-full text-xs ${viewing.finalCost != null ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border-ink/10 text-ink/70 hover:border-brand/30"}`}
                      onClick={() => handleFinalCost(viewing._id)}
                    >
                      <CheckCircle2 className="size-3.5" />
                      {viewing.finalCost != null ? "تحديث الفاتورة" : "اعتماد الفاتورة"}
                    </Button>
                    {viewing.finalCost != null && (
                      <span className="font-display text-sm font-black text-brand">{formatIQD(viewing.finalCost)}</span>
                    )}
                  </div>
                ) : viewing.finalCost != null ? (
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-600/8 px-4 py-3 text-sm">
                    <span className="font-bold text-ink/60">التكلفة النهائية</span>
                    <span className="font-display text-lg font-black text-emerald-700">{formatIQD(viewing.finalCost)}</span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Timeline + notes */}
            <div className="grid gap-5 p-6 lg:grid-cols-2">
              {/* Timeline */}
              <div>
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <CalendarClock className="size-4 text-gold-deep" />
                  سجل الصيانة
                </p>
                <div className="space-y-0 rounded-2xl border border-ink/5 bg-mist p-5">
                  {(viewing.statusHistory ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">لا يوجد سجل بعد.</p>
                  ) : (
                    [...(viewing.statusHistory ?? [])].reverse().map((e, i) => {
                      const meta = repairStatusMeta(e.status);
                      return (
                        <div key={e.at + e.status} className="relative flex gap-3 pb-5 last:pb-0">
                          {i < (viewing.statusHistory ?? []).length - 1 && (
                            <span className="absolute top-5 right-[7px] bottom-0 w-px bg-ink/10" />
                          )}
                          <span className={`mt-1.5 size-3.5 shrink-0 rounded-full ring-4 ring-white ${meta.dot}`} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-extrabold text-ink">{meta.label}</p>
                              <span className="text-[11px] text-muted-foreground">
                                {formatRepairDateTime(e.at)}
                              </span>
                            </div>
                            {e.note && <p className="mt-1 text-xs leading-relaxed text-ink/55">{e.note}</p>}
                            {e.byName && (
                              <p className="mt-0.5 text-[10.5px] text-muted-foreground">بواسطة: {e.byName}</p>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Notes */}
              <div>
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <StickyNote className="size-4 text-gold-deep" />
                  ملاحظات الفني والداخلية
                </p>
                <div className="space-y-3 rounded-2xl border border-ink/5 bg-mist p-5">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-ink/55">ملاحظات الفني (تظهر للعميل)</label>
                    <textarea
                      rows={3}
                      key={`tech-${viewing._id}`}
                      defaultValue={viewing.technicianNotes ?? ""}
                      placeholder="ملاحظات فنية حول التشخيص والإصلاح…"
                      className="w-full resize-none rounded-xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-ink/55">ملاحظات داخلية (خاصة بالفريق)</label>
                    <textarea
                      rows={3}
                      key={`int-${viewing._id}`}
                      defaultValue={viewing.internalNotes ?? ""}
                      placeholder="ملاحظات خاصة بالإدارة…"
                      className="w-full resize-none rounded-xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  {isManage && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={pendingId !== null}
                      className="gap-1.5 rounded-full bg-brand text-white hover:bg-brand-deep"
                      onClick={(e) => {
                        const root = e.currentTarget.closest("div.space-y-3");
                        const areas = root?.querySelectorAll("textarea") ?? [];
                        handleNotes(
                          viewing._id,
                          (areas[0] as HTMLTextAreaElement | undefined)?.value ?? "",
                          (areas[1] as HTMLTextAreaElement | undefined)?.value ?? "",
                        );
                      }}
                    >
                      <Send className="size-3.5" />
                      حفظ الملاحظات
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

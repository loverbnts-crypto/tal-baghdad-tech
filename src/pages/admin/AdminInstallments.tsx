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
import type { Id } from "@/convex/_generated/dataModel";
import type { InstallmentStatus } from "@/convex/schema";
import {
  exportInstallmentsCsv,
  formatIQD,
  formatInstallmentDateTime,
  INSTALLMENT_STATUSES,
  INSTALLMENT_STATUS_LABELS,
  installmentStatusMeta,
  printInstallmentRequest,
  waInstallmentLink,
} from "@/lib/installments-utils";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDownToLine,
  Banknote,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  Search,
  Send,
  StickyNote,
  User,
  Users,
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

type ListRequest = {
  _id: Id<"installmentRequests">;
  _creationTime: number;
  requestNumber: string;
  status: InstallmentStatus;
  statusHistory?: {
    status: InstallmentStatus;
    at: number;
    note?: string;
  }[];
  customer: { fullName: string; phone: string; province: string; city: string; address: string };
  financial: { nationalId: string; job: string; monthlySalary: number; employer: string };
  installment: {
    productId?: Id<"products">;
    productName: string;
    productPrice: number;
    downPayment: number;
    months: number;
    monthlyPayment: number;
  };
  notes?: string;
  documents?: { storageId: string; url: string; name: string }[];
  assignedTo?: Id<"users">;
  internalNotes?: string;
};

function StatusBadge({ status }: { status: InstallmentStatus }) {
  const meta = installmentStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

const STATUS_ACTIONS: { value: InstallmentStatus; label: string }[] = [
  { value: "approved", label: "موافقة" },
  { value: "rejected", label: "رفض" },
  { value: "needs_docs", label: "طلب مستندات" },
  { value: "completed", label: "إكمال" },
];

export default function AdminInstallments() {
  const { user } = useAuth();
  const isEmployee = user?.role === "employee";

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState<InstallmentStatus | "all">("all");
  const [provinceFilter, setProvinceFilter] = useState<string>("all");
  const [staffFilter, setStaffFilter] = useState<string>("all");
  const [viewing, setViewing] = useState<ListRequest | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const data = useQuery(api.installments.list, {
    search: debounced || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    province: provinceFilter === "all" ? undefined : provinceFilter,
    assignedTo: staffFilter === "all" ? undefined : (staffFilter as Id<"users">),
  });
  const stats = useQuery(api.installments.stats);
  const updateStatus = useMutation(api.installments.updateStatus);
  const updateNotes = useMutation(api.installments.updateInternalNotes);
  const assign = useMutation(api.installments.assign);

  const requests = data?.requests ?? [];
  const staff = data?.staff ?? [];
  const provinces = data?.provinces ?? [];
  const loading = data === undefined;

  const countOf = (s: InstallmentStatus) => stats?.byStatus?.[s] ?? 0;

  const staffName = (id?: string) => {
    if (!id) return "—";
    return staff.find((s) => s._id === id)?.name ?? "موظف";
  };

  const handleStatus = async (req: ListRequest, status: InstallmentStatus, note?: string) => {
    setPendingId(req._id);
    try {
      await updateStatus({ id: req._id, status, note });
      toast.success(`تم تحديث حالة ${req.requestNumber} إلى «${INSTALLMENT_STATUS_LABELS[status]}»`);
      setViewing((v) => (v && v._id === req._id ? { ...v, status } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleNotes = async (req: ListRequest, notes: string) => {
    setPendingId(req._id);
    try {
      await updateNotes({ id: req._id, notes: notes || undefined });
      toast.success("تم حفظ الملاحظات");
      setViewing((v) => (v && v._id === req._id ? { ...v, internalNotes: notes || undefined } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleAssign = async (req: ListRequest, assignedTo: string) => {
    setPendingId(req._id);
    try {
      await assign({ id: req._id, assignedTo: (assignedTo || undefined) as Id<"users"> | undefined });
      toast.success("تم تحديث المسؤول عن الطلب");
      setViewing((v) => (v && v._id === req._id ? { ...v, assignedTo: (assignedTo || undefined) as Id<"users"> | undefined } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const statusTabs: { value: InstallmentStatus | "all"; label: string; count: number }[] = [
    { value: "all", label: "الكل", count: stats?.total ?? 0 },
    ...INSTALLMENT_STATUSES.map((s) => ({
      value: s.value,
      label: s.label,
      count: countOf(s.value),
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <ClipboardCheck className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              طلبات التقسيط
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {loading ? "جارٍ التحميل…" : `${requests.length} طلب معروض`}
              {isEmployee && " — الموظف يرى الطلبات المسندة إليه فقط"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2 rounded-full border-ink/10 text-ink/70 hover:border-brand/30 hover:text-brand-deep"
            disabled={requests.length === 0}
            onClick={() => exportInstallmentsCsv(requests)}
          >
            <ArrowDownToLine className="size-4" />
            تصدير Excel
          </Button>
        </div>
      </div>

      {/* Stats chips */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <ClipboardCheck className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">{stats?.total ?? "–"}</p>
              <p className="text-[11px] text-muted-foreground">إجمالي الطلبات</p>
            </div>
          </CardContent>
        </Card>
        {INSTALLMENT_STATUSES.map((s) => (
          <Card key={s.value} className="rounded-2xl border-ink/5 bg-white shadow-soft">
            <CardContent className="flex items-center gap-3 p-4">
              <span className={`flex size-10 items-center justify-center rounded-xl ${s.badge}`}>
                <span className={`size-2.5 rounded-full ${s.dot}`} />
              </span>
              <div>
                <p className="font-display text-xl font-black text-ink">{countOf(s.value)}</p>
                <p className="text-[11px] text-muted-foreground">{s.label}</p>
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
            placeholder="ابحث برقم الطلب، اسم العميل، الهاتف أو المنتج…"
            className="h-11 w-full rounded-2xl border border-ink/10 bg-white pr-11 pl-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 lg:flex-1">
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
          <div className="flex items-center gap-2">
            <Select value={provinceFilter} onValueChange={setProvinceFilter}>
              <SelectTrigger size="sm" className="w-36 rounded-full">
                <SelectValue placeholder="المحافظة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل المحافظات</SelectItem>
                {provinces.map((p) => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!isEmployee && (
              <Select value={staffFilter} onValueChange={setStaffFilter}>
                <SelectTrigger size="sm" className="w-40 rounded-full">
                  <SelectValue placeholder="المسؤول" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الموظفين</SelectItem>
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
            جارٍ تحميل الطلبات…
          </div>
        </div>
      ) : requests.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-white px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
            <ClipboardCheck className="size-8 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold text-ink">لا توجد طلبات تقسيط</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              {statusFilter !== "all" || debounced || provinceFilter !== "all" || staffFilter !== "all"
                ? "لا توجد طلبات مطابقة لبحثك أو الفلتر الحالي."
                : "عندما يقدم العملاء طلبات من صفحة التقسيط، ستظهر هنا تلقائياً."}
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
                  <TableHead className="text-[11px] font-bold text-muted-foreground">المنتج</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الدفعة/القسط</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الحالة</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">المسؤول</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">التاريخ</TableHead>
                  <TableHead className="text-end text-[11px] font-bold text-muted-foreground">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((req) => (
                  <TableRow key={req._id} className="group transition-colors hover:bg-mist/60">
                    <TableCell className="font-display font-extrabold text-brand-deep">
                      {req.requestNumber}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-bold text-ink">{req.customer.fullName}</p>
                      <p dir="ltr" className="mt-0.5 text-right text-xs text-muted-foreground">
                        {req.customer.phone}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="max-w-[10rem] truncate text-sm text-ink/80">{req.installment.productName}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {req.installment.months} شهراً · {formatIQD(req.installment.monthlyPayment)}/شهر
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-ink/60">
                      <p>{formatIQD(req.installment.downPayment)} مقدماً</p>
                      <p className="text-[11px] text-muted-foreground">{formatIQD(req.installment.productPrice)}</p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={req.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-ink/60">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="size-3.5 text-ink/35" />
                        {staffName(req.assignedTo)}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatInstallmentDateTime(req._creationTime)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(req)}
                          aria-label="عرض التفاصيل"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => printInstallmentRequest(req)}
                          aria-label="طباعة"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-gold/10 hover:text-gold-deep"
                        >
                          <Printer className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            window.open(waInstallmentLink(req), "_blank")
                          }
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
            {requests.map((req) => (
              <div key={req._id} className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-brand-deep">
                    {req.requestNumber}
                  </span>
                  <StatusBadge status={req.status} />
                </div>
                <p className="mt-1.5 text-sm font-bold text-ink">{req.customer.fullName}</p>
                <p dir="ltr" className="mt-0.5 text-end text-xs text-muted-foreground">
                  {req.customer.phone}
                </p>
                <p className="mt-2 text-xs text-ink/55">
                  {req.installment.productName} · {req.installment.months} شهراً
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/55">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" />
                    {req.customer.province}
                  </span>
                  <span>{formatInstallmentDateTime(req._creationTime)}</span>
                  <span className="font-display font-black text-brand">
                    {formatIQD(req.installment.monthlyPayment)}/شهر
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => setViewing(req)}
                  >
                    <Eye className="size-3.5" />
                    التفاصيل
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => printInstallmentRequest(req)}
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
          <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto rounded-3xl border border-ink/5 bg-white p-0 shadow-lift">
            <div className="border-b border-ink/5 p-6">
              <DialogHeader className="text-start">
                <div className="flex flex-wrap items-center gap-3">
                  <DialogTitle className="font-display text-xl font-extrabold text-ink">
                    طلب {viewing.requestNumber}
                  </DialogTitle>
                  <StatusBadge status={viewing.status} />
                </div>
                <DialogDescription className="text-xs">
                  {formatInstallmentDateTime(viewing._creationTime)}
                </DialogDescription>
              </DialogHeader>

              {/* Action buttons (hidden for employees) */}
              {!isEmployee && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {STATUS_ACTIONS.map((action) => (
                    <Button
                      key={action.value}
                      type="button"
                      size="sm"
                      disabled={pendingId !== null || viewing.status === action.value}
                      variant={action.value === "rejected" ? "outline" : "default"}
                      className={`gap-1.5 rounded-full text-xs ${
                        action.value === "approved"
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : action.value === "rejected"
                            ? "border-ink/15 text-ink/70 hover:border-brand/40 hover:text-brand"
                            : action.value === "needs_docs"
                              ? "bg-sky-600 text-white hover:bg-sky-700"
                              : "bg-gold text-ink hover:bg-gold-deep hover:text-white"
                      }`}
                      onClick={() => handleStatus(viewing, action.value)}
                    >
                      {action.value === "approved" && <CheckCircle2 className="size-3.5" />}
                      {action.value === "rejected" && <XCircle className="size-3.5" />}
                      {action.value === "needs_docs" && <FileText className="size-3.5" />}
                      {action.value === "completed" && <ClipboardCheck className="size-3.5" />}
                      {action.label}
                    </Button>
                  ))}
                  <div className="mr-auto flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1.5 rounded-full border-ink/10 text-xs"
                      onClick={() => printInstallmentRequest(viewing)}
                    >
                      <Printer className="size-3.5" />
                      طباعة
                    </Button>
                    <Select
                      value={viewing.assignedTo ?? "none"}
                      disabled={pendingId !== null}
                      onValueChange={(v) => handleAssign(viewing, v === "none" ? "" : v)}
                    >
                      <SelectTrigger size="sm" className="w-44 rounded-full">
                        <SelectValue placeholder="المسؤول" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">بدون مسؤول</SelectItem>
                        {staff.map((s) => (
                          <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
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
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">المحافظة</dt>
                    <dd className="font-bold text-ink">{viewing.customer.province}</dd>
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
                <div className="mt-4 flex gap-2">
                  <a
                    href={`tel:${viewing.customer.phone}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white py-2 text-xs font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
                  >
                    <Phone className="size-3.5" />
                    اتصال
                  </a>
                  <a
                    href={waInstallmentLink(viewing)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#25d366]/30 bg-[#25d366]/5 py-2 text-xs font-bold text-[#1da851] transition-colors hover:bg-[#25d366]/15"
                  >
                    <MessageCircle className="size-3.5" />
                    واتساب
                  </a>
                </div>
              </div>

              {/* Financial */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <BriefcaseBusiness className="size-4 text-gold-deep" />
                  البيانات المالية
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الهوية الوطنية</dt>
                    <dd dir="ltr" className="font-bold text-ink">{viewing.financial.nationalId}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الوظيفة</dt>
                    <dd className="font-bold text-ink">{viewing.financial.job}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">جهة العمل</dt>
                    <dd className="font-bold text-ink">{viewing.financial.employer}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الراتب الشهري</dt>
                    <dd className="font-bold text-ink">{formatIQD(viewing.financial.monthlySalary)}</dd>
                  </div>
                </dl>
                <div className="mt-4 rounded-2xl border border-gold/30 bg-gold/8 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-ink/60">المنتج</span>
                    <span className="font-bold text-ink">{viewing.installment.productName}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-ink/60">السعر</span>
                    <span className="font-bold text-ink">{formatIQD(viewing.installment.productPrice)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-ink/60">الدفعة الأولى</span>
                    <span className="font-bold text-ink">{formatIQD(viewing.installment.downPayment)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-ink/60">المدة</span>
                    <span className="font-bold text-ink">{viewing.installment.months} شهراً</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-dashed border-gold/30 pt-2">
                    <span className="font-display font-extrabold text-ink">القسط الشهري</span>
                    <span className="font-display text-lg font-black text-brand">
                      {formatIQD(viewing.installment.monthlyPayment)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Documents */}
            <div className="px-6 pb-2">
              <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                <FileText className="size-4 text-brand-deep" />
                المستندات المرفقة
                <span className="mr-auto rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-bold text-brand-deep">
                  {(viewing.documents ?? []).length}
                </span>
              </p>
              {(viewing.documents ?? []).length === 0 ? (
                <p className="rounded-2xl border border-dashed border-ink/15 bg-mist px-4 py-6 text-center text-xs text-muted-foreground">
                  لم يرفق العميل أي مستندات مع هذا الطلب.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {(viewing.documents ?? []).map((d, i) => (
                    <a
                      key={d.storageId}
                      href={d.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 rounded-xl border border-ink/5 bg-mist px-4 py-3 text-sm transition-all hover:border-brand/30 hover:bg-brand/5"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand-deep">
                        <FileText className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold text-ink">{d.name}</span>
                        <span className="text-[11px] text-muted-foreground">المستند {i + 1}</span>
                      </span>
                      <Eye className="size-4 text-ink/35" />
                    </a>
                  ))}
                </div>
              )}
              {viewing.notes && (
                <div className="mt-4 rounded-2xl border border-ink/5 bg-mist p-4 text-sm">
                  <p className="mb-1 font-bold text-ink">ملاحظات العميل</p>
                  <p className="text-ink/65">{viewing.notes}</p>
                </div>
              )}
            </div>

            {/* Timeline + internal notes */}
            <div className="grid gap-5 p-6 lg:grid-cols-2">
              {/* Timeline */}
              <div>
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <CalendarClock className="size-4 text-gold-deep" />
                  مسار الحالة
                </p>
                <div className="space-y-0 rounded-2xl border border-ink/5 bg-mist p-5">
                  {(viewing.statusHistory ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">لا يوجد سجل بعد.</p>
                  ) : (
                    (viewing.statusHistory ?? []).map((e, i) => {
                      const meta = installmentStatusMeta(e.status);
                      return (
                        <div key={i} className="relative flex gap-3 pb-5 last:pb-0">
                          {i < (viewing.statusHistory ?? []).length - 1 && (
                            <span className="absolute top-5 right-[7px] bottom-0 w-px bg-ink/10" />
                          )}
                          <span className={`mt-1.5 size-3.5 shrink-0 rounded-full ring-4 ring-white ${meta.dot}`} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-extrabold text-ink">{meta.label}</p>
                              <span className="text-[11px] text-muted-foreground">
                                {formatInstallmentDateTime(e.at)}
                              </span>
                            </div>
                            {e.note && (
                              <p className="mt-1 text-xs leading-relaxed text-ink/55">{e.note}</p>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Internal notes */}
              <div>
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <StickyNote className="size-4 text-gold-deep" />
                  ملاحظات داخلية
                </p>
                <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                  <textarea
                    rows={5}
                    defaultValue={viewing.internalNotes ?? ""}
                    placeholder="ملاحظات خاصة بالفريق حول هذا الطلب…"
                    className="w-full resize-none rounded-xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                  />
                  {!isEmployee && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={pendingId !== null}
                      className="mt-3 gap-1.5 rounded-full bg-brand text-white hover:bg-brand-deep"
                      onClick={(e) => {
                        const value = (e.currentTarget.previousElementSibling as HTMLTextAreaElement)?.value ?? "";
                        handleNotes(viewing, value);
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

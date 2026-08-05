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
import type { CustomerTier, OrderStatus } from "@/convex/schema";
import {
  averageOrderValue,
  customerId,
  customerTierMeta,
  CUSTOMER_TIERS,
  exportCustomersCsv,
  initialsOf,
  printCustomerProfile,
  type Customer,
  type Order,
} from "@/lib/customers-utils";
import {
  formatIQD,
  formatOrderDate,
  formatOrderDateTime,
  GOVERNORATES,
  ORDER_STATUS_LABELS,
  orderStatusMeta,
  PAYMENT_LABELS,
  waCustomerLink,
} from "@/lib/orders-utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDownToLine,
  Banknote,
  Crown,
  Eye,
  History,
  Loader2,
  MapPin,
  MessageCircle,
  NotebookPen,
  PackageOpen,
  Phone,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  UserPlus,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

function TierBadge({ tier }: { tier: CustomerTier }) {
  const meta = customerTierMeta(tier);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

type SortValue = "newest" | "oldest" | "orders" | "spending";

/* ------------------------------------------------------------------ */
/*  Customer timeline — built from each order's statusHistory          */
/* ------------------------------------------------------------------ */

interface TimelineEvent {
  at: number;
  kind: "created" | "status";
  orderNumber: string;
  status?: OrderStatus;
}

/** Flatten every order's lifecycle (creation + each status change) into
 *  one chronological event stream, oldest → newest. */
function buildTimeline(orders: Order[]): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const o of orders) {
    events.push({ at: o._creationTime, kind: "created", orderNumber: o.orderNumber });
    for (const ev of o.statusHistory ?? []) {
      events.push({
        at: ev.at,
        kind: "status",
        orderNumber: o.orderNumber,
        status: ev.status,
      });
    }
  }
  events.sort((a, b) => a.at - b.at);
  return events;
}

function TimelineDot({ status }: { status?: OrderStatus }) {
  const meta = status ? orderStatusMeta(status) : null;
  return (
    <span className="relative z-10 mt-1 flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-white bg-mist shadow-soft">
      <span
        className={`size-3 rounded-full ${meta ? meta.dot : "bg-gold"}`}
      />
    </span>
  );
}

export default function AdminCustomers() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [govFilter, setGovFilter] = useState<string>("all");
  const [tierFilter, setTierFilter] = useState<CustomerTier | "all">("all");
  const [sort, setSort] = useState<SortValue>("newest");
  const [viewing, setViewing] = useState<Customer | null>(null);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const customers = useQuery(api.customers.list, {
    search: debounced || undefined,
    governorate: govFilter === "all" ? undefined : govFilter,
    tier: tierFilter === "all" ? undefined : tierFilter,
    sort,
  });
  const stats = useQuery(api.customers.stats);
  const profile = useQuery(
    api.customers.get,
    viewing ? { id: viewing._id } : "skip",
  );
  const updateNotes = useMutation(api.customers.updateNotes);

  const loading = customers === undefined;
  const list = customers ?? [];

  const countOf = (t: CustomerTier) => stats?.byTier[t] ?? 0;

  const handleSaveNotes = async () => {
    if (!viewing) return;
    setSavingNotes(true);
    try {
      await updateNotes({ id: viewing._id, notes });
      toast.success("تم حفظ الملاحظات الخاصة بالعميل");
      setViewing((v) => (v ? { ...v, notes } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSavingNotes(false);
    }
  };

  const openProfile = (customer: Customer) => {
    setViewing(customer);
    setNotes(customer.notes ?? "");
  };

  const profileOrders = profile?.orders ?? [];

  const timeline = useMemo(
    () => (profileOrders.length > 0 ? buildTimeline(profileOrders) : []),
    [profileOrders],
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <Users className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              إدارة العملاء
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {loading
                ? "جارٍ التحميل…"
                : `${list.length} عميل معروض — يُبنى السجل تلقائياً من الطلبات`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2 rounded-full border-ink/10 text-ink/70 hover:border-brand/30 hover:text-brand-deep"
            disabled={list.length === 0}
            onClick={() => exportCustomersCsv(list)}
          >
            <ArrowDownToLine className="size-4" />
            تصدير Excel
          </Button>
        </div>
      </div>

      {/* Stats chips */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Users className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats?.total ?? "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">إجمالي العملاء</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sky-600/10 text-sky-700">
              <UserPlus className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {countOf("new")}
              </p>
              <p className="text-[11px] text-muted-foreground">عملاء جدد</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-gold/15 text-gold-deep">
              <RotateCcw className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {countOf("returning")}
              </p>
              <p className="text-[11px] text-muted-foreground">عملاء عائدون</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Crown className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {countOf("vip")}
              </p>
              <p className="text-[11px] text-muted-foreground">عملاء VIP</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700">
              <Wallet className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">
                {stats ? formatIQD(stats.totalSpent) : "–"}
              </p>
              <p className="text-[11px] text-muted-foreground">إجمالي الإنفاق (مسلّم)</p>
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
            placeholder="ابحث بالاسم أو رقم الهاتف…"
            className="h-11 w-full rounded-2xl border border-ink/10 bg-white pr-11 pl-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Select value={govFilter} onValueChange={setGovFilter}>
            <SelectTrigger className="h-11 rounded-2xl border-ink/10 bg-white">
              <SelectValue placeholder="كل المحافظات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المحافظات</SelectItem>
              {GOVERNORATES.map((g) => (
                <SelectItem key={g} value={g}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={tierFilter}
            onValueChange={(v) => setTierFilter(v as CustomerTier | "all")}
          >
            <SelectTrigger className="h-11 rounded-2xl border-ink/10 bg-white">
              <SelectValue placeholder="كل الحالات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              {CUSTOMER_TIERS.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as SortValue)}>
            <SelectTrigger className="h-11 rounded-2xl border-ink/10 bg-white">
              <SelectValue placeholder="الترتيب" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">الأحدث نشاطاً</SelectItem>
              <SelectItem value="oldest">الأقدم نشاطاً</SelectItem>
              <SelectItem value="orders">الأكثر طلبات</SelectItem>
              <SelectItem value="spending">الأعلى إنفاقاً</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-ink/5 bg-white py-24">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            جارٍ تحميل العملاء…
          </div>
        </div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-white px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
            <Sparkles className="size-8 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold text-ink">
              لا يوجد عملاء
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              {debounced || govFilter !== "all" || tierFilter !== "all"
                ? "لا يوجد عملاء يطابقون البحث أو الفلاتر الحالية."
                : "عندما يطلب العملاء من المتجر، يُنشأ ملف لكل رقم هاتف تلقائياً هنا."}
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
                  <TableHead className="text-[11px] font-bold text-muted-foreground">رقم العميل</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الاسم</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">المحافظة</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الطلبات</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">إجمالي الإنفاق (مسلّم)</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">آخر طلب</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الحالة</TableHead>
                  <TableHead className="text-end text-[11px] font-bold text-muted-foreground">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((customer) => (
                  <TableRow
                    key={customer._id}
                    className="group cursor-pointer transition-colors hover:bg-mist/60"
                    onClick={() => openProfile(customer)}
                  >
                    <TableCell className="font-display font-extrabold text-brand-deep">
                      {customerId(customer)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-grad text-xs font-extrabold text-white">
                          {initialsOf(customer.name)}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-ink">
                            {customer.name}
                          </p>
                          <p dir="ltr" className="mt-0.5 text-right text-xs text-muted-foreground">
                            {customer.phone}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-sm text-ink/70">
                        <MapPin className="size-3.5 text-ink/35" />
                        {customer.governorate ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                        <ShoppingBag className="size-3.5 text-ink/35" />
                        {customer.orderCount}
                      </span>
                    </TableCell>
                    <TableCell className="font-display text-sm font-black text-brand">
                      {formatIQD(customer.totalSpent)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatOrderDate(customer.lastOrderDate)}
                    </TableCell>
                    <TableCell>
                      <TierBadge tier={customer.tier} />
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openProfile(customer)}
                          aria-label="عرض الملف"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => printCustomerProfile(customer, [])}
                          aria-label="طباعة الملف"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-gold/10 hover:text-gold-deep"
                        >
                          <Printer className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            window.open(
                              waCustomerLink(
                                customer.phone,
                                `مرحباً ${customer.name} 👋، يسرنا التواصل معك`,
                              ),
                              "_blank",
                            )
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
            {list.map((customer) => (
              <div
                key={customer._id}
                className="cursor-pointer p-4"
                onClick={() => openProfile(customer)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold text-brand-deep">
                    {customerId(customer)}
                  </span>
                  <TierBadge tier={customer.tier} />
                </div>
                <div className="mt-2 flex items-center gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-grad text-xs font-extrabold text-white">
                    {initialsOf(customer.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">
                      {customer.name}
                    </p>
                    <p dir="ltr" className="text-end text-xs text-muted-foreground">
                      {customer.phone}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/55">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" />
                    {customer.governorate ?? "—"}
                  </span>
                  <span>{customer.orderCount} طلب</span>
                  <span className="font-display font-black text-brand">
                    {formatIQD(customer.totalSpent)}
                  </span>
                  <span>{formatOrderDate(customer.lastOrderDate)}</span>
                </div>
                <div className="mt-3 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => openProfile(customer)}
                  >
                    <Eye className="size-3.5" />
                    الملف
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => window.open(waCustomerLink(customer.phone, `مرحباً ${customer.name} 👋`), "_blank")}
                  >
                    <MessageCircle className="size-3.5" />
                    واتساب
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Customer profile dialog */}
      <Dialog open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        {viewing && (
          <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto rounded-3xl border border-ink/5 bg-white p-0 shadow-lift">
            <div className="border-b border-ink/5 p-6">
              <DialogHeader className="text-start">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-grad text-base font-extrabold text-white">
                    {initialsOf(viewing.name)}
                  </span>
                  <div>
                    <DialogTitle className="font-display text-xl font-extrabold text-ink">
                      {viewing.name}
                    </DialogTitle>
                    <DialogDescription className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-display font-extrabold text-brand-deep">
                        {customerId(viewing)}
                      </span>
                      <span dir="ltr">{viewing.phone}</span>
                    </DialogDescription>
                  </div>
                  <div className="mr-auto">
                    <TierBadge tier={viewing.tier} />
                  </div>
                </div>
              </DialogHeader>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-2 gap-3 p-6 sm:grid-cols-5">
              {[
                { label: "عدد الطلبات", value: String(viewing.orderCount), icon: ShoppingBag, cls: "text-brand" },
                { label: "الإنفاق (مسلّم)", value: formatIQD(viewing.totalSpent), icon: Wallet, cls: "text-emerald-700" },
                {
                  label: "متوسط قيمة الطلب",
                  value: formatIQD(averageOrderValue(viewing)),
                  icon: Banknote,
                  cls: "text-gold-deep",
                },
                { label: "أول طلب", value: formatOrderDate(viewing.firstOrderDate), icon: Sparkles, cls: "text-sky-700" },
                { label: "آخر طلب", value: formatOrderDate(viewing.lastOrderDate), icon: RotateCcw, cls: "text-violet-700" },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-ink/5 bg-mist p-3.5 text-center"
                >
                  <s.icon className={`mx-auto size-4 ${s.cls}`} />
                  <p className="font-display mt-1.5 truncate text-sm font-black text-ink">
                    {s.value}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-5 px-6 pb-2 lg:grid-cols-2">
              {/* Contact info */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <Phone className="size-4 text-brand-deep" />
                  بيانات العميل
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الهاتف</dt>
                    <dd dir="ltr" className="font-bold text-ink">{viewing.phone}</dd>
                  </div>
                  {viewing.altPhone && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">هاتف بديل</dt>
                      <dd dir="ltr" className="font-bold text-ink">{viewing.altPhone}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">المحافظة</dt>
                    <dd className="font-bold text-ink">{viewing.governorate ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">المدينة</dt>
                    <dd className="font-bold text-ink">{viewing.city ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">العنوان</dt>
                    <dd className="max-w-[55%] text-end font-bold text-ink">{viewing.address ?? "—"}</dd>
                  </div>
                  {viewing.landmark && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">أقرب معلم</dt>
                      <dd className="font-bold text-ink">{viewing.landmark}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-4 flex gap-2">
                  <a
                    href={`tel:${viewing.phone}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white py-2 text-xs font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
                  >
                    <Phone className="size-3.5" />
                    اتصال
                  </a>
                  <a
                    href={waCustomerLink(viewing.phone, `مرحباً ${viewing.name} 👋`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#25d366]/30 bg-[#25d366]/5 py-2 text-xs font-bold text-[#1da851] transition-colors hover:bg-[#25d366]/15"
                  >
                    <MessageCircle className="size-3.5" />
                    واتساب
                  </a>
                </div>
              </div>

              {/* Private notes */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <NotebookPen className="size-4 text-gold-deep" />
                  ملاحظات خاصة (مرئية للمشرفين فقط)
                </p>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={5}
                  placeholder="أضف ملاحظات عن هذا العميل (تفضيلات، ملاحظات توصيل، تنبيهات…)…"
                  className="w-full resize-none rounded-2xl border border-ink/10 bg-white p-3 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                />
                <Button
                  type="button"
                  className="mt-3 w-full gap-2 rounded-full bg-brand text-white shadow-brand hover:bg-brand-deep"
                  disabled={savingNotes || notes === (viewing.notes ?? "")}
                  onClick={handleSaveNotes}
                >
                  {savingNotes ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <NotebookPen className="size-4" />
                  )}
                  حفظ الملاحظات
                </Button>
              </div>
            </div>

            {/* Customer timeline */}
            <div className="px-6 pb-2">
              <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                <History className="size-4 text-gold-deep" />
                التسلسل الزمني للعميل
              </p>
              {profile === undefined ? (
                <div className="flex items-center justify-center rounded-2xl border border-ink/5 py-10 text-sm text-muted-foreground">
                  <Loader2 className="ml-2 size-4 animate-spin text-brand" />
                  جارٍ تحميل السجل…
                </div>
              ) : timeline.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink/15 py-10 text-center">
                  <History className="size-6 text-ink/30" />
                  <p className="text-sm text-muted-foreground">لا توجد أحداث بعد</p>
                </div>
              ) : (
                <div className="rounded-2xl border border-ink/5 p-5">
                  <div className="relative">
                    {/* vertical line */}
                    <span className="absolute top-1 bottom-1 right-[17px] w-px bg-ink/10" />
                    <div className="space-y-4">
                      {timeline.map((ev, i) => {
                        const meta = ev.status ? orderStatusMeta(ev.status) : null;
                        const isCreated = ev.kind === "created";
                        return (
                          <div key={i} className="relative flex items-start gap-3">
                            <TimelineDot status={ev.status} />
                            <div className="min-w-0 flex-1 pt-0.5">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-display text-sm font-extrabold text-ink">
                                  {isCreated ? (
                                    <>تم إنشاء الطلب {ev.orderNumber}</>
                                  ) : (
                                    <>تغيّرت حالة {ev.orderNumber}</>
                                  )}
                                </span>
                                {meta && (
                                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                                    <span className={`size-1.5 rounded-full ${meta.dot}`} />
                                    {meta.label}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {new Date(ev.at).toLocaleString("ar-IQ", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Order history */}
            <div className="px-6 pb-2">
              <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                <ShoppingBag className="size-4 text-brand-deep" />
                سجل الطلبات الكامل ({profileOrders.length})
              </p>
              {profile === undefined ? (
                <div className="flex items-center justify-center rounded-2xl border border-ink/5 py-10 text-sm text-muted-foreground">
                  <Loader2 className="ml-2 size-4 animate-spin text-brand" />
                  جارٍ تحميل السجل…
                </div>
              ) : profileOrders.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink/15 py-10 text-center">
                  <PackageOpen className="size-6 text-ink/30" />
                  <p className="text-sm text-muted-foreground">لا توجد طلبات</p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-ink/5">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="text-[11px] font-bold text-muted-foreground">رقم الطلب</TableHead>
                        <TableHead className="text-[11px] font-bold text-muted-foreground">التاريخ</TableHead>
                        <TableHead className="text-[11px] font-bold text-muted-foreground">الحالة</TableHead>
                        <TableHead className="text-[11px] font-bold text-muted-foreground">الدفع</TableHead>
                        <TableHead className="text-end text-[11px] font-bold text-muted-foreground">الإجمالي</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {profileOrders.map((o) => (
                        <TableRow key={o._id} className="transition-colors hover:bg-mist/60">
                          <TableCell className="font-display font-extrabold text-brand-deep">
                            {o.orderNumber}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {formatOrderDateTime(o._creationTime)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="rounded-full border-ink/10 bg-white text-[10px] font-bold text-ink/70"
                            >
                              {ORDER_STATUS_LABELS[o.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-ink/60">
                            {PAYMENT_LABELS[o.paymentMethod]}
                          </TableCell>
                          <TableCell className="text-end font-display text-sm font-black text-brand">
                            {formatIQD(o.total)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex flex-col gap-2 p-6 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="flex-1 gap-2 rounded-full border-brand/30 text-brand hover:bg-brand hover:text-white"
                onClick={() =>
                  printCustomerProfile(viewing, profileOrders)
                }
              >
                <Printer className="size-4" />
                طباعة ملف العميل
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1 gap-2 rounded-full border-ink/10 text-ink/70 hover:border-brand/30 hover:text-brand-deep"
                onClick={() => exportCustomersCsv([viewing])}
              >
                <ArrowDownToLine className="size-4" />
                تصدير بياناته
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

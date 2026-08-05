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
import type { OrderStatus } from "@/convex/schema";
import {
  exportOrdersCsv,
  formatIQD,
  formatOrderDateTime,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  orderStatusMeta,
  PAYMENT_LABELS,
  printInvoice,
  waCustomerLink,
  type Order,
} from "@/lib/orders-utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDownToLine,
  Banknote,
  Eye,
  Loader2,
  MapPin,
  MessageCircle,
  PackageOpen,
  Phone,
  Printer,
  Search,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const meta = orderStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export default function AdminOrders() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [viewing, setViewing] = useState<Order | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const data = useQuery(api.orders.list, {
    search: debounced || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });
  const stats = useQuery(api.orders.stats);
  const updateStatus = useMutation(api.orders.updateStatus);

  const handleStatusChange = async (order: Order, status: OrderStatus) => {
    setPendingId(order._id);
    try {
      await updateStatus({ id: order._id, status });
      toast.success(`تم تحديث حالة ${order.orderNumber} إلى «${ORDER_STATUS_LABELS[status]}»`);
      setViewing((v) => (v && v._id === order._id ? { ...v, status } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const orders = data ?? [];
  const loading = data === undefined;

  const countOf = (s: OrderStatus) => stats?.byStatus[s] ?? 0;

  const statusTabs: { value: OrderStatus | "all"; label: string; count: number }[] = [
    { value: "all", label: "الكل", count: stats?.total ?? 0 },
    ...ORDER_STATUSES.map((s) => ({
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
            <ShoppingCart className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              إدارة الطلبات
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {loading ? "جارٍ التحميل…" : `${orders.length} طلب معروض`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2 rounded-full border-ink/10 text-ink/70 hover:border-brand/30 hover:text-brand-deep"
            disabled={orders.length === 0}
            onClick={() => exportOrdersCsv(orders)}
          >
            <ArrowDownToLine className="size-4" />
            تصدير CSV
          </Button>
        </div>
      </div>

      {/* Stats chips */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <ShoppingCart className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">{stats?.total ?? "–"}</p>
              <p className="text-[11px] text-muted-foreground">إجمالي الطلبات</p>
            </div>
          </CardContent>
        </Card>
        {ORDER_STATUSES.filter((s) => s.value === "new" || s.value === "shipped" || s.value === "delivered" || s.value === "cancelled").map(
          (s) => (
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
          ),
        )}
      </div>

      {/* Search + filters */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink/35" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم الطلب، اسم العميل، الهاتف أو المحافظة…"
            className="h-11 w-full rounded-2xl border border-ink/10 bg-white pr-11 pl-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
          />
        </div>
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
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-ink/5 bg-white py-24">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            جارٍ تحميل الطلبات…
          </div>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-white px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
            <PackageOpen className="size-8 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold text-ink">لا توجد طلبات</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              {statusFilter !== "all" || debounced
                ? "لا توجد طلبات مطابقة لبحثك أو الفلتر الحالي."
                : "عندما يطلب العملاء من المتجر، ستظهر طلباتهم هنا تلقائياً."}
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
                  <TableHead className="text-[11px] font-bold text-muted-foreground">المحافظة</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الإجمالي</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الدفع</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">الحالة</TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">التاريخ</TableHead>
                  <TableHead className="text-end text-[11px] font-bold text-muted-foreground">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order._id} className="group transition-colors hover:bg-mist/60">
                    <TableCell className="font-display font-extrabold text-brand-deep">
                      {order.orderNumber}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-bold text-ink">{order.customer.name}</p>
                      <p dir="ltr" className="mt-0.5 text-right text-xs text-muted-foreground">
                        {order.customer.phone}
                      </p>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-sm text-ink/70">
                        <MapPin className="size-3.5 text-ink/35" />
                        {order.customer.governorate}
                      </span>
                    </TableCell>
                    <TableCell className="font-display text-sm font-black text-brand">
                      {formatIQD(order.total)}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink/60">
                        <Banknote className="size-3.5 text-ink/35" />
                        {PAYMENT_LABELS[order.paymentMethod]}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={order.status}
                        disabled={pendingId !== null}
                        onValueChange={(value) =>
                          handleStatusChange(order, value as OrderStatus)
                        }
                      >
                        <SelectTrigger size="sm" className="w-32 rounded-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ORDER_STATUSES.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatOrderDateTime(order._creationTime)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(order)}
                          aria-label="عرض التفاصيل"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => printInvoice(order)}
                          aria-label="طباعة الفاتورة"
                          className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-gold/10 hover:text-gold-deep"
                        >
                          <Printer className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            window.open(
                              waCustomerLink(
                                order.customer.phone,
                                `مرحباً ${order.customer.name} 👋، بخصوص طلبك رقم ${order.orderNumber}`,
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
            {orders.map((order) => (
              <div key={order._id} className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-brand-deep">
                    {order.orderNumber}
                  </span>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-1.5 text-sm font-bold text-ink">{order.customer.name}</p>
                <p dir="ltr" className="mt-0.5 text-end text-xs text-muted-foreground">
                  {order.customer.phone}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/55">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" />
                    {order.customer.governorate}
                  </span>
                  <span>{formatOrderDateTime(order._creationTime)}</span>
                  <span className="font-display font-black text-brand">{formatIQD(order.total)}</span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => setViewing(order)}
                  >
                    <Eye className="size-3.5" />
                    التفاصيل
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 rounded-full border-ink/10 text-xs"
                    onClick={() => printInvoice(order)}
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

      {/* Order detail dialog */}
      <Dialog open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        {viewing && (
          <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto rounded-3xl border border-ink/5 bg-white p-0 shadow-lift">
            <div className="border-b border-ink/5 p-6">
              <DialogHeader className="text-start">
                <div className="flex flex-wrap items-center gap-3">
                  <DialogTitle className="font-display text-xl font-extrabold text-ink">
                    الطلب {viewing.orderNumber}
                  </DialogTitle>
                  <StatusBadge status={viewing.status} />
                </div>
                <DialogDescription className="text-xs">
                  {formatOrderDateTime(viewing._creationTime)}
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="grid gap-5 p-6 sm:grid-cols-2">
              {/* Customer */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <Phone className="size-4 text-brand-deep" />
                  بيانات العميل
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الاسم</dt>
                    <dd className="font-bold text-ink">{viewing.customer.name}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الهاتف</dt>
                    <dd dir="ltr" className="font-bold text-ink">{viewing.customer.phone}</dd>
                  </div>
                  {viewing.customer.altPhone && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">بديل</dt>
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
                  {viewing.customer.landmark && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">أقرب معلم</dt>
                      <dd className="font-bold text-ink">{viewing.customer.landmark}</dd>
                    </div>
                  )}
                  {viewing.customer.notes && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">ملاحظات</dt>
                      <dd className="max-w-[55%] text-end font-bold text-ink">{viewing.customer.notes}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Delivery & payment */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <Truck className="size-4 text-gold-deep" />
                  التوصيل والدفع
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">طريقة التوصيل</dt>
                    <dd className="font-bold text-ink">{viewing.estimatedDelivery}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">طريقة الدفع</dt>
                    <dd className="font-bold text-ink">{PAYMENT_LABELS[viewing.paymentMethod]}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">الحالة</dt>
                    <dd>
                      <Select
                        value={viewing.status}
                        disabled={pendingId !== null}
                        onValueChange={(value) =>
                          handleStatusChange(viewing, value as OrderStatus)
                        }
                      >
                        <SelectTrigger size="sm" className="w-32 rounded-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ORDER_STATUSES.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </dd>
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
                    href={waCustomerLink(
                      viewing.customer.phone,
                      `مرحباً ${viewing.customer.name} 👋، بخصوص طلبك رقم ${viewing.orderNumber}`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#25d366]/30 bg-[#25d366]/5 py-2 text-xs font-bold text-[#1da851] transition-colors hover:bg-[#25d366]/15"
                  >
                    <MessageCircle className="size-3.5" />
                    واتساب
                  </a>
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="px-6 pb-2">
              <p className="font-display mb-3 text-sm font-extrabold text-ink">المنتجات</p>
              <div className="divide-y divide-ink/5 rounded-2xl border border-ink/5">
                {viewing.items.map((item) => (
                  <div key={item.productId} className="flex items-center gap-3 p-3.5">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.nameAr}
                        className="size-12 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand/10">
                        <PackageOpen className="size-5 text-brand-deep" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{item.nameAr}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatIQD(item.price)} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-ink">
                      {formatIQD(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="space-y-1.5 p-6 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>المجموع الفرعي</span>
                <span className="font-bold text-ink">{formatIQD(viewing.subtotal)}</span>
              </div>
              {viewing.discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>الخصم</span>
                  <span className="font-bold">- {formatIQD(viewing.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>رسوم التوصيل</span>
                <span className="font-bold text-ink">{formatIQD(viewing.shippingFee)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-ink/10 pt-3">
                <span className="font-display text-base font-extrabold text-ink">الإجمالي</span>
                <span className="font-display text-2xl font-black text-brand">
                  {formatIQD(viewing.total)}
                </span>
              </div>
              <div className="pt-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2 rounded-full border-brand/30 text-brand hover:bg-brand hover:text-white"
                  onClick={() => printInvoice(viewing)}
                >
                  <Printer className="size-4" />
                  طباعة الفاتورة
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

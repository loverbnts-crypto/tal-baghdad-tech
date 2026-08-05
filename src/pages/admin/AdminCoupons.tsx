import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import type {
  CouponAppliesTo,
  CouponCustomerLimit,
  CouponType,
} from "@/convex/schema";
import {
  COUPON_APPLIES,
  COUPON_APPLIES_LABELS,
  COUPON_CUSTOMER_LIMITS,
  COUPON_CUSTOMER_LIMIT_LABELS,
  COUPON_STATUS_META,
  COUPON_TYPES,
  couponStatus,
  formatCouponDate,
  formatCouponDateTime,
  formatCouponValue,
  formatIQD,
  fromLocalInput,
  parseOptionalNumber,
  toLocalInput,
  type Coupon,
  type CouponStatus,
} from "@/lib/coupons-utils";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  Copy,
  Gift,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Tags,
  TicketPercent,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Stat card                                                          */
/* ------------------------------------------------------------------ */

function StatCard({
  label,
  value,
  sub,
  icon,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-ink/5 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/40">
      <div className={cn("absolute inset-y-0 right-0 w-1", accent)} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-muted-foreground">{label}</p>
          <p className="font-display mt-1 truncate text-xl font-black tracking-tight text-ink">
            {value}
          </p>
          {sub && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{sub}</p>}
        </div>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/8 text-brand-deep">
          {icon}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Create / edit dialog                                               */
/* ------------------------------------------------------------------ */

interface CouponDraft {
  code: string;
  type: CouponType;
  description: string;
  discountValue: string;
  startAt: string;
  expiresAt: string;
  maxUses: string;
  usesPerCustomer: string;
  minOrderAmount: string;
  maxDiscount: string;
  active: boolean;
  appliesTo: CouponAppliesTo;
  categoryIds: string[];
  productIds: Id<"products">[];
  customerLimit: CouponCustomerLimit;
}

function emptyDraft(): CouponDraft {
  return {
    code: "",
    type: "percentage",
    description: "",
    discountValue: "",
    startAt: "",
    expiresAt: "",
    maxUses: "",
    usesPerCustomer: "",
    minOrderAmount: "",
    maxDiscount: "",
    active: true,
    appliesTo: "all",
    categoryIds: [],
    productIds: [],
    customerLimit: "everyone",
  };
}

function draftFromCoupon(c: Coupon): CouponDraft {
  return {
    code: c.code,
    type: c.type,
    description: c.description ?? "",
    discountValue: String(c.discountValue),
    startAt: toLocalInput(c.startAt),
    expiresAt: toLocalInput(c.expiresAt),
    maxUses: c.maxUses !== undefined ? String(c.maxUses) : "",
    usesPerCustomer: c.usesPerCustomer !== undefined ? String(c.usesPerCustomer) : "",
    minOrderAmount: c.minOrderAmount !== undefined ? String(c.minOrderAmount) : "",
    maxDiscount: c.maxDiscount !== undefined ? String(c.maxDiscount) : "",
    active: c.active,
    appliesTo: c.appliesTo,
    categoryIds: c.categoryIds ?? [],
    productIds: c.productIds ?? [],
    customerLimit: c.customerLimit,
  };
}

function CouponDialog({
  open,
  onOpenChange,
  editing,
  categories,
  products,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Coupon | null;
  categories: string[];
  products: { _id: Id<"products">; nameAr: string; nameEn?: string; category?: string }[];
}) {
  const createCoupon = useMutation(api.coupons.create);
  const updateCoupon = useMutation(api.coupons.update);
  const [draft, setDraft] = useState<CouponDraft>(emptyDraft());
  const [saving, setSaving] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  // (Re)seed the draft when the dialog opens
  const [lastSeed, setLastSeed] = useState<string>("");
  const seedKey = open ? (editing?._id ?? "new") : "";
  if (seedKey !== lastSeed) {
    setLastSeed(seedKey);
    setDraft(editing ? draftFromCoupon(editing) : emptyDraft());
    setProductSearch("");
  }

  const set = <K extends keyof CouponDraft>(key: K, value: CouponDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const toggleCategory = (cat: string) =>
    setDraft((d) => ({
      ...d,
      categoryIds: d.categoryIds.includes(cat)
        ? d.categoryIds.filter((c) => c !== cat)
        : [...d.categoryIds, cat],
    }));

  const toggleProduct = (id: Id<"products">) =>
    setDraft((d) => ({
      ...d,
      productIds: d.productIds.includes(id)
        ? d.productIds.filter((p) => p !== id)
        : [...d.productIds, id],
    }));

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.nameAr.toLowerCase().includes(q) ||
        (p.nameEn ?? "").toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  const handleSave = async () => {
    const args = {
      code: draft.code,
      type: draft.type,
      description: draft.description.trim() || undefined,
      discountValue: Number(draft.discountValue),
      startAt: fromLocalInput(draft.startAt),
      expiresAt: fromLocalInput(draft.expiresAt),
      maxUses: parseOptionalNumber(draft.maxUses),
      usesPerCustomer: parseOptionalNumber(draft.usesPerCustomer),
      minOrderAmount: parseOptionalNumber(draft.minOrderAmount),
      maxDiscount: parseOptionalNumber(draft.maxDiscount),
      active: draft.active,
      appliesTo: draft.appliesTo,
      categoryIds: draft.appliesTo === "categories" ? draft.categoryIds : undefined,
      productIds: draft.appliesTo === "products" ? draft.productIds : undefined,
      customerLimit: draft.customerLimit,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateCoupon({ id: editing._id, ...args });
        toast.success("تم تحديث الكوبون بنجاح");
      } else {
        await createCoupon(args);
        toast.success("تم إنشاء الكوبون بنجاح");
      }
      onOpenChange(false);
    } catch (error) {
      const data = (error as { data?: unknown } | null)?.data;
      toast.error(
        typeof data === "string" && data.length > 0
          ? data
          : "تعذر حفظ الكوبون، حاول مرة أخرى",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2 text-lg font-extrabold text-ink">
            <span className="bg-brand-gold-grad flex size-8 items-center justify-center rounded-xl text-white">
              <TicketPercent className="size-4" />
            </span>
            {editing ? `تعديل كوبون ${editing.code}` : "كوبون جديد"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            حدد قواعد الكوبون — يتم التحقق من كل القواعد تلقائياً عند إتمام الطلب.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* ---- Basics ---- */}
          <section className="rounded-2xl border border-ink/5 bg-mist/50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
              <BadgePercent className="size-4 text-brand-deep" />
              أساسيات الكوبون
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  رمز الكوبون *
                </Label>
                <Input
                  dir="ltr"
                  value={draft.code}
                  onChange={(e) => set("code", e.target.value.toUpperCase())}
                  placeholder="RAMADAN10"
                  className="text-center font-mono font-bold uppercase tracking-widest"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  3-20 حرفاً (حروف وأرقام و _ - فقط)
                </p>
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  نوع الخصم *
                </Label>
                <Select
                  value={draft.type}
                  onValueChange={(v) => set("type", v as CouponType)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUPON_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {COUPON_TYPES.find((t) => t.value === draft.type)?.hint}
                </p>
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  {draft.type === "percentage"
                    ? "نسبة الخصم (٪) *"
                    : draft.type === "fixed"
                      ? "قيمة الخصم (د.ع) *"
                      : "قيمة العرض"}
                </Label>
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  disabled={draft.type === "free_shipping"}
                  value={draft.discountValue}
                  onChange={(e) => set("discountValue", e.target.value)}
                  placeholder={draft.type === "percentage" ? "10" : "5000"}
                  className="text-end"
                />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  وصف الكوبون <span className="font-normal text-muted-foreground">(اختياري)</span>
                </Label>
                <Input
                  value={draft.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="مثال: خصم رمضان للطلبات فوق 50 ألف"
                />
              </div>
            </div>
          </section>

          {/* ---- Rules ---- */}
          <section className="rounded-2xl border border-ink/5 bg-mist/50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
              <CalendarClock className="size-4 text-brand-deep" />
              القواعد والفترة
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  تاريخ البداية <span className="font-normal text-muted-foreground">(اختياري)</span>
                </Label>
                <Input
                  type="datetime-local"
                  dir="ltr"
                  value={draft.startAt}
                  onChange={(e) => set("startAt", e.target.value)}
                  className="text-end"
                />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  تاريخ الانتهاء <span className="font-normal text-muted-foreground">(اختياري)</span>
                </Label>
                <Input
                  type="datetime-local"
                  dir="ltr"
                  value={draft.expiresAt}
                  onChange={(e) => set("expiresAt", e.target.value)}
                  className="text-end"
                />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  الحد الأقصى للاستخدام <span className="font-normal text-muted-foreground">(غير محدود إذا تُرك فارغاً)</span>
                </Label>
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  value={draft.maxUses}
                  onChange={(e) => set("maxUses", e.target.value)}
                  placeholder="100"
                  className="text-end"
                />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  الاستخدام لكل عميل <span className="font-normal text-muted-foreground">(غير محدود إذا تُرك فارغاً)</span>
                </Label>
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  value={draft.usesPerCustomer}
                  onChange={(e) => set("usesPerCustomer", e.target.value)}
                  placeholder="1"
                  className="text-end"
                />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  الحد الأدنى للطلب <span className="font-normal text-muted-foreground">(د.ع)</span>
                </Label>
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  value={draft.minOrderAmount}
                  onChange={(e) => set("minOrderAmount", e.target.value)}
                  placeholder="50000"
                  className="text-end"
                />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-bold text-ink/70">
                  الحد الأقصى للخصم <span className="font-normal text-muted-foreground">(د.ع — للنسبة المئوية)</span>
                </Label>
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  value={draft.maxDiscount}
                  onChange={(e) => set("maxDiscount", e.target.value)}
                  placeholder="15000"
                  className="text-end"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-ink/5 bg-white px-4 py-3">
              <div>
                <p className="text-sm font-extrabold text-ink">تفعيل الكوبون</p>
                <p className="text-[11px] text-muted-foreground">
                  الكوبونات الموقوفة لا تُقبل عند إتمام الطلب
                </p>
              </div>
              <Switch
                checked={draft.active}
                onCheckedChange={(v) => set("active", v)}
              />
            </div>
          </section>

          {/* ---- Applies to ---- */}
          <section className="rounded-2xl border border-ink/5 bg-mist/50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
              <Tags className="size-4 text-brand-deep" />
              نطاق التطبيق
            </h3>
            <div className="grid gap-2 sm:grid-cols-3">
              {COUPON_APPLIES.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  onClick={() => set("appliesTo", a.value)}
                  className={cn(
                    "flex flex-col gap-0.5 rounded-xl border-2 p-3 text-start transition-all duration-200",
                    draft.appliesTo === a.value
                      ? "border-brand bg-brand/5"
                      : "border-ink/10 bg-white hover:border-brand/30",
                  )}
                >
                  <span className="text-sm font-extrabold text-ink">{a.label}</span>
                  <span className="text-[11px] text-muted-foreground">{a.hint}</span>
                </button>
              ))}
            </div>

            {draft.appliesTo === "categories" && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-bold text-ink/70">اختر الفئات:</p>
                {categories.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-ink/15 px-4 py-3 text-xs text-muted-foreground">
                    لا توجد فئات في المتجر بعد
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const checked = draft.categoryIds.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={cn(
                            "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-all duration-150",
                            checked
                              ? "border-brand bg-brand text-white"
                              : "border-ink/10 bg-white text-ink/70 hover:border-brand/40",
                          )}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleCategory(cat)}
                            className={cn(
                              "size-3.5 border-ink/20 data-[state=checked]:border-brand data-[state=checked]:bg-brand",
                              checked && "border-white/40",
                            )}
                          />
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {draft.appliesTo === "products" && (
              <div className="mt-4">
                <Input
                  dir="rtl"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="ابحث عن منتج…"
                  className="mb-2"
                />
                {products.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-ink/15 px-4 py-3 text-xs text-muted-foreground">
                    لا توجد منتجات في المتجر بعد
                  </p>
                ) : (
                  <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-ink/10 bg-white p-2">
                    {filteredProducts.map((p) => {
                      const checked = draft.productIds.includes(p._id);
                      return (
                        <button
                          key={p._id}
                          type="button"
                          onClick={() => toggleProduct(p._id)}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition-colors",
                            checked ? "bg-brand/8" : "hover:bg-mist",
                          )}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleProduct(p._id)}
                            className="size-3.5 border-ink/20 data-[state=checked]:border-brand data-[state=checked]:bg-brand"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold text-ink">
                              {p.nameAr}
                            </span>
                            {p.category && (
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {p.category}
                              </span>
                            )}
                          </span>
                          <CheckCircle2
                            className={cn(
                              "size-4 shrink-0",
                              checked ? "text-brand" : "text-transparent",
                            )}
                          />
                        </button>
                      );
                    })}
                    {filteredProducts.length === 0 && (
                      <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                        لا توجد نتائج مطابقة
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* ---- Customer limits ---- */}
          <section className="rounded-2xl border border-ink/5 bg-mist/50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
              <Users className="size-4 text-brand-deep" />
              قيود العملاء
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {COUPON_CUSTOMER_LIMITS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => set("customerLimit", c.value)}
                  className={cn(
                    "flex flex-col gap-0.5 rounded-xl border-2 p-3 text-start transition-all duration-200",
                    draft.customerLimit === c.value
                      ? "border-brand bg-brand/5"
                      : "border-ink/10 bg-white hover:border-brand/30",
                  )}
                >
                  <span className="text-sm font-extrabold text-ink">{c.label}</span>
                  <span className="text-[11px] text-muted-foreground">{c.hint}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <DialogFooter className="gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            <X className="size-4" />
            إلغاء
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn-shine gap-2 bg-brand text-white hover:bg-brand-deep"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            {editing ? "حفظ التعديلات" : "إنشاء الكوبون"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Coupon row                                                         */
/* ------------------------------------------------------------------ */

function CouponRow({
  coupon,
  onEdit,
  onToggle,
  onDelete,
}: {
  coupon: Coupon;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const status = couponStatus(coupon);
  const meta = COUPON_STATUS_META[status];

  return (
    <div className="flex flex-col gap-4 border-b border-ink/5 px-5 py-4 transition-colors last:border-0 hover:bg-mist/50 sm:flex-row sm:items-center">
      {/* Code + description */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-brand-gold-grad font-mono rounded-lg px-2.5 py-1 text-xs font-black tracking-widest text-white shadow-brand">
            {coupon.code}
          </span>
          <Badge
            variant="outline"
            className={cn(
              "rounded-full text-[10px] font-bold",
              meta.badge,
            )}
          >
            <span className={cn("ml-1 size-1.5 rounded-full", meta.dot)} />
            {meta.label}
          </Badge>
        </div>
        {coupon.description && (
          <p className="mt-1.5 truncate text-xs text-muted-foreground">
            {coupon.description}
          </p>
        )}
        <p className="mt-1 text-[11px] text-muted-foreground">
          {coupon.startAt ? formatCouponDate(coupon.startAt) : ""}
          {coupon.startAt && coupon.expiresAt ? " ← " : coupon.expiresAt && !coupon.startAt ? "حتى " : ""}
          {coupon.expiresAt ? formatCouponDate(coupon.expiresAt) : ""}
          {!coupon.startAt && !coupon.expiresAt && "بدون فترة محددة"}
        </p>
      </div>

      {/* Value */}
      <div className="flex items-center gap-2 sm:w-32 sm:flex-col sm:items-start sm:gap-0">
        <span className="text-[10px] font-bold uppercase text-muted-foreground sm:hidden">
          قيمة الخصم
        </span>
        <span className="font-display text-sm font-black text-brand">
          {formatCouponValue(coupon)}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {COUPON_TYPES.find((t) => t.value === coupon.type)?.label}
        </span>
      </div>

      {/* Scope */}
      <div className="sm:w-36">
        <span className="text-[10px] font-bold uppercase text-muted-foreground sm:hidden">
          يطبق على
        </span>
        <p className="text-xs font-bold text-ink">{COUPON_APPLIES_LABELS[coupon.appliesTo]}</p>
        <p className="text-[11px] text-muted-foreground">
          {coupon.appliesTo === "categories"
            ? `${coupon.categoryIds?.length ?? 0} فئة`
            : coupon.appliesTo === "products"
              ? `${coupon.productIds?.length ?? 0} منتج`
              : "جميع المنتجات"}
        </p>
      </div>

      {/* Customer limit */}
      <div className="sm:w-36">
        <span className="text-[10px] font-bold uppercase text-muted-foreground sm:hidden">
          قيد العميل
        </span>
        <p className="text-xs font-bold text-ink">
          {COUPON_CUSTOMER_LIMIT_LABELS[coupon.customerLimit]}
        </p>
      </div>

      {/* Usage */}
      <div className="sm:w-32">
        <span className="text-[10px] font-bold uppercase text-muted-foreground sm:hidden">
          الاستخدام
        </span>
        <p className="text-sm font-extrabold text-ink">
          {coupon.usageCount.toLocaleString("en-US")}
          {coupon.maxUses !== undefined && (
            <span className="text-[11px] font-normal text-muted-foreground">
              {" "}
              / {coupon.maxUses.toLocaleString("en-US")}
            </span>
          )}
        </p>
        <p className="truncate text-[11px] text-emerald-700">
          خصم {formatIQD(coupon.totalDiscountGiven)}
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 sm:shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onEdit}
          className="size-8 rounded-lg text-ink/60 hover:bg-brand/8 hover:text-brand-deep"
          aria-label="تعديل"
        >
          <Pencil className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggle}
          className={cn(
            "size-8 rounded-lg",
            coupon.active
              ? "text-emerald-600 hover:bg-emerald-600/10"
              : "text-ink/40 hover:bg-ink/5",
          )}
          aria-label={coupon.active ? "إيقاف" : "تفعيل"}
          title={coupon.active ? "إيقاف الكوبون" : "تفعيل الكوبون"}
        >
          {coupon.active ? (
            <CheckCircle2 className="size-3.5" />
          ) : (
            <Gift className="size-3.5" />
          )}
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg text-ink/40 hover:bg-brand/8 hover:text-brand"
              aria-label="حذف"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="font-display font-extrabold text-ink">
                حذف الكوبون {coupon.code}؟
              </AlertDialogTitle>
              <AlertDialogDescription>
                سيتم حذف الكوبون وجميع سجلات استخدامه نهائياً. لا يمكن التراجع عن هذا الإجراء.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction
                onClick={onDelete}
                className="bg-brand text-white hover:bg-brand-deep"
              >
                نعم، احذف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

const STATUS_FILTERS: { value: "all" | CouponStatus; label: string }[] = [
  { value: "all", label: "الكل" },
  { value: "active", label: "نشط" },
  { value: "scheduled", label: "مجدول" },
  { value: "expired", label: "منتهي" },
  { value: "inactive", label: "موقوف" },
];

export default function AdminCoupons() {
  const coupons = useQuery(api.coupons.list);
  const stats = useQuery(api.coupons.stats);
  const refs = useQuery(api.coupons.catalogRefs);

  const toggleActive = useMutation(api.coupons.toggleActive);
  const removeCoupon = useMutation(api.coupons.remove);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | CouponType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | CouponStatus>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);

  const filtered = useMemo(() => {
    if (!coupons) return [];
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      if (typeFilter !== "all" && c.type !== typeFilter) return false;
      if (statusFilter !== "all" && couponStatus(c) !== statusFilter) return false;
      if (q) {
        const hay = `${c.code} ${c.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [coupons, search, typeFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditing(c);
    setDialogOpen(true);
  };

  const handleToggle = async (c: Coupon) => {
    try {
      const res = await toggleActive({ id: c._id });
      toast.success(res.active ? `تم تفعيل الكوبون ${c.code}` : `تم إيقاف الكوبون ${c.code}`);
    } catch (error) {
      const data = (error as { data?: unknown } | null)?.data;
      toast.error(typeof data === "string" ? data : "تعذر تحديث حالة الكوبون");
    }
  };

  const handleDelete = async (c: Coupon) => {
    try {
      await removeCoupon({ id: c._id });
      toast.success(`تم حذف الكوبون ${c.code}`);
    } catch (error) {
      const data = (error as { data?: unknown } | null)?.data;
      toast.error(typeof data === "string" ? data : "تعذر حذف الكوبون");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display flex items-center gap-2 text-2xl font-black tracking-tight text-ink">
            <span className="bg-brand-gold-grad flex size-10 items-center justify-center rounded-2xl text-white shadow-brand">
              <TicketPercent className="size-5" />
            </span>
            الكوبونات والخصومات
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            أنشئ أكواد الخصم وحدد قواعدها وشاهد أداءها مباشرة.
          </p>
        </div>
        <Button
          onClick={openCreate}
          className="btn-shine gap-2 rounded-full bg-brand px-5 text-sm font-bold text-white shadow-brand hover:bg-brand-deep"
        >
          <Plus className="size-4" />
          كوبون جديد
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="كوبونات نشطة"
          value={stats ? String(stats.active) : "…"}
          sub={stats ? `من أصل ${stats.total}` : undefined}
          icon={<Gift className="size-4.5" />}
          accent="bg-emerald-600"
        />
        <StatCard
          label="كوبونات منتهية"
          value={stats ? String(stats.expired) : "…"}
          icon={<CalendarClock className="size-4.5" />}
          accent="bg-brand"
        />
        <StatCard
          label="عدد الاستخدامات"
          value={stats ? stats.totalUses.toLocaleString("en-US") : "…"}
          icon={<Users className="size-4.5" />}
          accent="bg-gold"
        />
        <StatCard
          label="إجمالي الخصم الممنوح"
          value={stats ? formatIQD(stats.totalDiscountGiven) : "…"}
          icon={<TrendingUp className="size-4.5" />}
          accent="bg-sky-600"
        />
        <StatCard
          label="الإيرادات المحققة"
          value={stats ? formatIQD(stats.revenueGenerated) : "…"}
          icon={<ShoppingBag className="size-4.5" />}
          accent="bg-violet-600"
        />
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برمز الكوبون أو الوصف…"
            className="rounded-full pr-9"
          />
        </div>
        <Select
          value={typeFilter}
          onValueChange={(v) => setTypeFilter(v as "all" | CouponType)}
        >
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="النوع" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الأنواع</SelectItem>
            {COUPON_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1.5 overflow-x-auto rounded-full border border-ink/10 bg-white p-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                "whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150",
                statusFilter === f.value
                  ? "bg-brand-grad text-white shadow-brand"
                  : "text-ink/60 hover:bg-mist",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-ink/5 bg-white">
        {coupons === undefined ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            جارٍ تحميل الكوبونات…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <span className="bg-brand-gold-grad flex size-14 items-center justify-center rounded-2xl text-white">
              <TicketPercent className="size-6" />
            </span>
            <div>
              <p className="font-display text-base font-extrabold text-ink">
                {coupons.length === 0 ? "لا توجد كوبونات بعد" : "لا توجد نتائج مطابقة"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {coupons.length === 0
                  ? "أنشئ أول كوبون خصم لعملائك من زر «كوبون جديد»"
                  : "جرّب تعديل البحث أو الفلاتر"}
              </p>
            </div>
            {coupons.length === 0 && (
              <Button
                onClick={openCreate}
                className="gap-2 rounded-full bg-brand px-5 text-sm font-bold text-white hover:bg-brand-deep"
              >
                <Plus className="size-4" />
                كوبون جديد
              </Button>
            )}
          </div>
        ) : (
          <div>
            <div className="hidden grid-cols-[1fr_auto_auto_auto_auto_auto] gap-4 border-b border-ink/5 bg-mist/60 px-5 py-2.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground sm:grid">
              <span>الكوبون</span>
              <span className="w-32">الخصم</span>
              <span className="w-36">يطبق على</span>
              <span className="w-36">قيد العميل</span>
              <span className="w-32">الاستخدام</span>
              <span className="w-28">إجراءات</span>
            </div>
            {filtered.map((c) => (
              <CouponRow
                key={c._id}
                coupon={c}
                onEdit={() => openEdit(c)}
                onToggle={() => handleToggle(c)}
                onDelete={() => handleDelete(c)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create / edit dialog */}
      <CouponDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        categories={refs?.categories ?? []}
        products={refs?.products ?? []}
      />
    </div>
  );
}

import type { Doc } from "@/convex/_generated/dataModel";
import type {
  CouponAppliesTo,
  CouponCustomerLimit,
  CouponType,
} from "@/convex/schema";

export type Coupon = Doc<"coupons">;

/* ------------------------------------------------------------------ */
/*  Coupon types                                                       */
/* ------------------------------------------------------------------ */

export const COUPON_TYPES: {
  value: CouponType;
  label: string;
  hint: string;
  icon: string;
}[] = [
  {
    value: "percentage",
    label: "نسبة مئوية",
    hint: "مثال: خصم 10٪ من قيمة الطلب",
    icon: "٪",
  },
  {
    value: "fixed",
    label: "خصم ثابت",
    hint: "مثال: خصم 10,000 د.ع من الإجمالي",
    icon: "₪",
  },
  {
    value: "free_shipping",
    label: "شحن مجاني",
    hint: "إلغاء رسوم التوصيل بالكامل",
    icon: "🚚",
  },
];

export const COUPON_TYPE_LABELS: Record<CouponType, string> = {
  percentage: "نسبة مئوية",
  fixed: "خصم ثابت",
  free_shipping: "شحن مجاني",
};

/** Human display of the discount value, e.g. "10٪" / "5,000 د.ع" / "مجاني". */
export function formatCouponValue(coupon: Pick<Coupon, "type" | "discountValue">): string {
  if (coupon.type === "percentage") return `${coupon.discountValue}٪`;
  if (coupon.type === "fixed") return `${coupon.discountValue.toLocaleString("en-US")} د.ع`;
  return "مجاني";
}

/* ------------------------------------------------------------------ */
/*  Applies to                                                         */
/* ------------------------------------------------------------------ */

export const COUPON_APPLIES: {
  value: CouponAppliesTo;
  label: string;
  hint: string;
}[] = [
  { value: "all", label: "المتجر كاملاً", hint: "ينطبق على جميع المنتجات" },
  { value: "categories", label: "فئات محددة", hint: "ينطبق على فئات مختارة فقط" },
  { value: "products", label: "منتجات محددة", hint: "ينطبق على منتجات مختارة فقط" },
];

export const COUPON_APPLIES_LABELS: Record<CouponAppliesTo, string> = {
  all: "المتجر كاملاً",
  categories: "فئات محددة",
  products: "منتجات محددة",
};

/* ------------------------------------------------------------------ */
/*  Customer limits                                                    */
/* ------------------------------------------------------------------ */

export const COUPON_CUSTOMER_LIMITS: {
  value: CouponCustomerLimit;
  label: string;
  hint: string;
}[] = [
  { value: "everyone", label: "الجميع", hint: "بدون قيود على العميل" },
  { value: "first_order", label: "الطلب الأول فقط", hint: "للعملاء الجدد الذين لم يطلبوا مسبقاً" },
  { value: "returning", label: "العملاء العائدون", hint: "للمتسوقين الذين أتموا طلبين أو أكثر" },
  { value: "vip", label: "عملاء VIP", hint: "حصرياً لعملاء فئة VIP" },
];

export const COUPON_CUSTOMER_LIMIT_LABELS: Record<CouponCustomerLimit, string> = {
  everyone: "الجميع",
  first_order: "الطلب الأول فقط",
  returning: "العملاء العائدون",
  vip: "عملاء VIP",
};

/* ------------------------------------------------------------------ */
/*  Status                                                             */
/* ------------------------------------------------------------------ */

export type CouponStatus = "active" | "inactive" | "scheduled" | "expired";

export function couponStatus(coupon: Pick<Coupon, "active" | "startAt" | "expiresAt">, now = Date.now()): CouponStatus {
  if (!coupon.active) return "inactive";
  if (coupon.startAt && now < coupon.startAt) return "scheduled";
  if (coupon.expiresAt && now > coupon.expiresAt) return "expired";
  return "active";
}

export const COUPON_STATUS_META: Record<
  CouponStatus,
  { label: string; badge: string; dot: string }
> = {
  active: {
    label: "نشط",
    badge: "bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/25",
    dot: "bg-emerald-600",
  },
  inactive: {
    label: "موقوف",
    badge: "bg-ink/8 text-ink/60 ring-1 ring-ink/15",
    dot: "bg-ink/50",
  },
  scheduled: {
    label: "مجدول",
    badge: "bg-sky-600/10 text-sky-700 ring-1 ring-sky-600/25",
    dot: "bg-sky-600",
  },
  expired: {
    label: "منتهي",
    badge: "bg-brand/10 text-brand ring-1 ring-brand/25",
    dot: "bg-brand",
  },
};

/* ------------------------------------------------------------------ */
/*  Dates & formatting                                                 */
/* ------------------------------------------------------------------ */

export function formatCouponDate(ts?: number): string {
  if (!ts) return "بدون تاريخ";
  return new Date(ts).toLocaleString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatCouponDateTime(ts?: number): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("ar-IQ", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatIQD(amount: number): string {
  return `${Math.round(amount).toLocaleString("en-US")} د.ع`;
}

/** Converts an epoch-ms timestamp into a `<input type="datetime-local">` value. */
export function toLocalInput(ts?: number): string {
  if (!ts) return "";
  const d = new Date(ts - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

/** Parses a datetime-local input value into epoch-ms (undefined when empty). */
export function fromLocalInput(value: string): number | undefined {
  const s = value.trim();
  if (!s) return undefined;
  const ts = new Date(s).getTime();
  return Number.isFinite(ts) ? ts : undefined;
}

/** Optional numeric input → number | undefined. */
export function parseOptionalNumber(value: string): number | undefined {
  const s = value.trim();
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

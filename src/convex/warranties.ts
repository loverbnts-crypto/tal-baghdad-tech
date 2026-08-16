import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { hasSectionAccess, isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import {
  warrantyClaimStatusValidator,
  warrantyStatusValidator,
  type WarrantyClaimStatus,
  type WarrantyStatus,
} from "./schema";
import { canViewWarranty } from "./warrantyAccess";
import { normalizeOrderPhone } from "./orderAccess";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

/* ------------------------------------------------------------------ */
/*  Defaults & helpers                                                */
/* ------------------------------------------------------------------ */

export const DEFAULT_WARRANTY_MONTHS = 12;
const EXPIRING_SOON_DAYS = 30;
const DAY_MS = 86_400_000;

export const DEFAULT_WARRANTY_TERMS =
  "يشمل الضمان عيوب التصنيع وقطع الغيار وفق شروط الشركة المصنعة. " +
  "لا يشمل الضمان الكسر، الأضرار الناتجة عن سوء الاستخدام، دخول الماء، " +
  "أو فتح الجهاز خارج مراكز الصيانة المعتمدة. يبدأ سريان الضمان من تاريخ الاستلام.";

/** Fresh status derived from the certificate dates (void wins; never stale). */
export function warrantyStatusOf(
  warranty: Pick<Doc<"warranties">, "status" | "warrantyEndDate">,
): WarrantyStatus {
  if (warranty.status === "void") return "void";
  const now = Date.now();
  if (now > warranty.warrantyEndDate) return "expired";
  if (warranty.warrantyEndDate - now <= EXPIRING_SOON_DAYS * DAY_MS) {
    return "expiring_soon";
  }
  return "active";
}

/** End-of-warranty date = start + N calendar months. */
export function addMonths(start: number, months: number): number {
  const d = new Date(start);
  d.setMonth(d.getMonth() + months);
  return d.getTime();
}

/* ------------------------------------------------------------------ */
/*  Authorization guards                                              */
/* ------------------------------------------------------------------ */

/** Throws unless the caller is signed in with any ACTIVE staff role
 *  (suspended staff are rejected even with an old session). */
async function requireStaffAccess(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("يجب تسجيل الدخول أولاً");
  const user = await ctx.db.get(userId);
  if (!user || !isStaffRole(user.role) || isStaffSuspended(user)) {
    throw new ConvexError("غير مصرح — هذه المنطقة للمشرفين فقط");
  }
  return { userId, user };
}

/** Throws unless the caller may manage warranties (Super Admin / Admin). */
async function requireWarrantyManage(ctx: Ctx) {
  const authed = await requireStaffAccess(ctx);
  if (!hasSectionAccess(authed.user.role, "warranties")) {
    throw new ConvexError("غير مصرح — صلاحية الضمان غير متاحة لدورك");
  }
  if (
    authed.user.role !== "super_admin" &&
    authed.user.role !== "admin"
  ) {
    throw new ConvexError("غير مصرح — إدارة الضمان للمشرفين فقط");
  }
  return authed;
}

/** Any staff member from the users table (for assignment dropdowns). */
async function staffNames(ctx: Ctx) {
  const users = await ctx.db.query("users").take(200);
  return users
    .filter((u) => isStaffRole(u.role))
    .map((u) => ({
      _id: u._id,
      name: u.name ?? u.email ?? "موظف",
    }));
}

async function staffNameOf(
  ctx: Ctx,
  userId: string,
): Promise<string | undefined> {
  const u = await ctx.db.get(userId as Doc<"users">["_id"]);
  return u?.name ?? u?.email ?? undefined;
}

/* ------------------------------------------------------------------ */
/*  Auto-generation (called from orders.updateStatus on delivery)      */
/* ------------------------------------------------------------------ */

/**
 * Creates one warranty certificate per product line item of a delivered
 * order. Idempotent: an order that already has warranties is skipped.
 * Sequential numbers (TB-WRN-XXXX) are minted from the storeSettings counter.
 */
export async function generateWarrantiesForOrder(
  ctx: MutationCtx,
  order: Doc<"orders">,
): Promise<{ generated: number; skipped: number }> {
  const existing = await ctx.db
    .query("warranties")
    .withIndex("by_orderNumber", (q) => q.eq("orderNumber", order.orderNumber))
    .first();
  if (existing) return { generated: 0, skipped: order.items.length };

  let settings = await ctx.db.query("storeSettings").first();
  const deliveredAt =
    order.statusHistory?.find((e) => e.status === "delivered")?.at ??
    Date.now();
  const purchaseDate = deliveredAt;

  let nextNumber = (settings?.lastWarrantyNumber ?? 1000) + 1;
  let generated = 0;

  for (const item of order.items) {
    const product = await ctx.db.get(item.productId);
    const months = product?.warrantyMonths ?? DEFAULT_WARRANTY_MONTHS;
    const warrantyStartDate = deliveredAt;
    const warrantyEndDate = addMonths(warrantyStartDate, months);

    const warrantyNumber = `TB-WRN-${nextNumber}`;
    nextNumber += 1;

    await ctx.db.insert("warranties", {
      warrantyNumber,
      orderId: order._id,
      orderNumber: order.orderNumber,
      invoiceNumber: order.orderNumber,
      productId: item.productId,
      productName: product?.nameAr ?? item.nameAr,
      productImage: item.image ?? product?.images?.[0]?.url,
      brand: product?.brand,
      serialNumber: undefined,
      customerName: order.customer.name,
      customerPhone: order.customer.phone,
      purchaseDate,
      warrantyStartDate,
      warrantyEndDate,
      warrantyMonths: months,
      status: "active",
      terms: DEFAULT_WARRANTY_TERMS,
      timeline: [{ status: "activated", at: deliveredAt }],
      notes: undefined,
    });
    generated += 1;
  }

  if (settings) {
    await ctx.db.patch(settings._id, { lastWarrantyNumber: nextNumber - 1 });
  } else {
    await ctx.db.insert("storeSettings", {
      karbalaFee: 3000,
      otherFee: 7000,
      lastOrderNumber: 1000,
      lastWarrantyNumber: nextNumber - 1,
    });
  }

  return { generated, skipped: 0 };
}

/* ------------------------------------------------------------------ */
/*  Public query — customer warranty lookup                            */
/* ------------------------------------------------------------------ */

/**
 * Public: lookup a warranty by its number + the phone used at purchase, or
 * by phone + invoice number.
 *
 * Ownership is verified server-side (src/convex/warrantyAccess.ts): the
 * certificate is NEVER revealed by the (sequential, guessable) warranty
 * number alone — the caller must prove the exact phone stored on the
 * certificate. The same phone normalization as the order lookup is used
 * (normalizeOrderPhone from orderAccess.ts). Anything other than the exact
 * phone (missing, blank, wrong) raises the same "not found" error so no data
 * ever leaks. Returns the certificate (with a fresh status) plus its claim
 * history.
 */
export const lookup = query({
  args: {
    warrantyNumber: v.optional(v.string()),
    phone: v.string(),
    invoiceNumber: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let warranty: Doc<"warranties"> | null = null;

    const num = (args.warrantyNumber ?? "").trim().toUpperCase();
    if (num) {
      warranty = await ctx.db
        .query("warranties")
        .withIndex("by_warrantyNumber", (q) => q.eq("warrantyNumber", num))
        .first();
    } else {
      const phone = normalizeOrderPhone(args.phone);
      const invoice = (args.invoiceNumber ?? "").trim().toUpperCase();
      if (phone && invoice) {
        warranty = await ctx.db
          .query("warranties")
          .withIndex("by_phone", (q) => q.eq("customerPhone", phone))
          .filter((q) => q.eq(q.field("invoiceNumber"), invoice))
          .first();
      }
    }

    // Ownership proof: the phone used at purchase is required and must match
    // the one stored on the certificate. A warranty number alone never
    // reveals anything — a missing/blank/wrong phone is treated exactly like
    // "not found" so no data leaks.
    if (
      !warranty ||
      !canViewWarranty(
        warranty,
        args.warrantyNumber,
        args.phone,
        args.invoiceNumber,
      )
    ) {
      throw new ConvexError(
        "لم يتم العثور على ضمان مطابق — تحقق من البيانات وأعد المحاولة",
      );
    }

    const claims = await ctx.db
      .query("warrantyClaims")
      .withIndex("by_warranty", (q) => q.eq("warrantyId", warranty._id))
      .order("desc")
      .take(50);

    return {
      warranty: { ...warranty, status: warrantyStatusOf(warranty) },
      claims,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

/** Staff: warranties with search + status/brand filters + staff list. */
export const list = query({
  args: {
    search: v.optional(v.string()),
    status: v.optional(warrantyStatusValidator),
    brand: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireStaffAccess(ctx);

    const all = await ctx.db.query("warranties").order("desc").take(400);
    const q = (args.search ?? "").trim().toLowerCase();

    const warranties = all
      .map((w) => ({ ...w, status: warrantyStatusOf(w) }))
      .filter((w) => {
        if (args.status && w.status !== args.status) return false;
        if (args.brand && (w.brand ?? "") !== args.brand) return false;
        if (q) {
          const hay = `${w.warrantyNumber} ${w.customerName} ${
            w.customerPhone
          } ${w.serialNumber ?? ""} ${w.invoiceNumber} ${w.productName} ${
            w.brand ?? ""
          }`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    const brands = [
      ...new Set(all.map((w) => w.brand).filter((b): b is string => !!b)),
    ].sort((a, b) => a.localeCompare(b, "ar"));

    return { warranties, brands, staff: await staffNames(ctx) };
  },
});

/** Staff: dashboard counters (active / expiring / expired / claims). */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireStaffAccess(ctx);

    const warranties = await ctx.db.query("warranties").take(400);
    const claims = await ctx.db.query("warrantyClaims").take(400);

    let active = 0;
    let expiringSoon = 0;
    let expired = 0;
    let voidCount = 0;
    for (const w of warranties) {
      const s = warrantyStatusOf(w);
      if (s === "active") active += 1;
      else if (s === "expiring_soon") expiringSoon += 1;
      else if (s === "expired") expired += 1;
      else voidCount += 1;
    }

    const byStatus: Record<WarrantyClaimStatus, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      repaired: 0,
      replaced: 0,
      closed: 0,
    };
    for (const c of claims) byStatus[c.status] += 1;

    return {
      total: warranties.length,
      active,
      expiringSoon,
      expired,
      voidCount,
      claimsTotal: claims.length,
      pendingClaims: byStatus.pending,
      byClaimStatus: byStatus,
    };
  },
});

/** Staff: a single warranty + its claims (full detail view). */
export const get = query({
  args: { id: v.id("warranties") },
  handler: async (ctx, { id }) => {
    await requireStaffAccess(ctx);
    const warranty = await ctx.db.get(id);
    if (!warranty) throw new ConvexError("الضمان غير موجود");

    const claims = await ctx.db
      .query("warrantyClaims")
      .withIndex("by_warranty", (q) => q.eq("warrantyId", warranty._id))
      .order("desc")
      .take(50);

    return {
      warranty: { ...warranty, status: warrantyStatusOf(warranty) },
      claims,
      staff: await staffNames(ctx),
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Staff mutations — warranty record                                  */
/* ------------------------------------------------------------------ */

/** Manage: update the serial/IMEI, notes, or terms of a warranty. */
export const updateWarrantyInfo = mutation({
  args: {
    id: v.id("warranties"),
    serialNumber: v.optional(v.string()),
    notes: v.optional(v.string()),
    terms: v.optional(v.string()),
  },
  handler: async (ctx, { id, serialNumber, notes, terms }) => {
    const authed = await requireWarrantyManage(ctx);
    const warranty = await ctx.db.get(id);
    if (!warranty) throw new ConvexError("الضمان غير موجود");

    const patch: Partial<Doc<"warranties">> = {};
    if (serialNumber !== undefined) {
      patch.serialNumber = serialNumber.trim() || undefined;
    }
    if (notes !== undefined) patch.notes = notes.trim() || undefined;
    if (terms !== undefined) patch.terms = terms.trim() || undefined;

    const timeline = warranty.timeline ?? [];
    if (serialNumber !== undefined || notes !== undefined) {
      patch.timeline = [
        ...timeline,
        {
          status: "updated",
          at: Date.now(),
          byName: authed.user.name ?? authed.user.email,
          note: serialNumber !== undefined ? "تحديث الرقم التسلسلي / IMEI" : "تحديث الملاحظات",
        },
      ];
    }

    await ctx.db.patch(id, patch);
    return { ok: true };
  },
});

/* ------------------------------------------------------------------ */
/*  Warranty claims                                                    */
/* ------------------------------------------------------------------ */

/** Manage: open a new claim against a warranty. */
export const createClaim = mutation({
  args: {
    warrantyId: v.id("warranties"),
    issue: v.string(),
    assignedTo: v.optional(v.id("users")),
  },
  handler: async (ctx, { warrantyId, issue, assignedTo }) => {
    const authed = await requireWarrantyManage(ctx);
    const warranty = await ctx.db.get(warrantyId);
    if (!warranty) throw new ConvexError("الضمان غير موجود");
    if (!issue.trim()) throw new ConvexError("يرجى وصف المشكلة المبلغ عنها");

    const settings = await ctx.db.query("storeSettings").first();
    const nextNumber = (settings?.lastWarrantyClaimNumber ?? 1000) + 1;
    if (settings) {
      await ctx.db.patch(settings._id, { lastWarrantyClaimNumber: nextNumber });
    }

    const claimNumber = `TB-CLM-${nextNumber}`;
    const assignedName = assignedTo
      ? await staffNameOf(ctx, assignedTo)
      : undefined;
    const byName = authed.user.name ?? authed.user.email;

    await ctx.db.insert("warrantyClaims", {
      claimNumber,
      warrantyId,
      warrantyNumber: warranty.warrantyNumber,
      status: "pending",
      issue: issue.trim(),
      diagnosis: undefined,
      resolution: undefined,
      repairType: undefined,
      assignedTo,
      assignedName,
      timeline: [
        {
          status: "pending",
          at: Date.now(),
          byName,
          note: "تم فتح المطالبة",
        },
      ],
      notes: undefined,
    });

    // Reflect the claim on the warranty timeline.
    const timeline = warranty.timeline ?? [];
    await ctx.db.patch(warrantyId, {
      timeline: [
        ...timeline,
        { status: "claim_submitted", at: Date.now(), byName, note: `مطالبة ${claimNumber}` },
      ],
    });

    return { ok: true, claimNumber };
  },
});

/**
 * Staff: advance a claim through its workflow.
 * Super Admin / Admin may act on any claim; Employees may only process
 * claims assigned to them (enforced here, server-side).
 */
export const updateClaimStatus = mutation({
  args: {
    id: v.id("warrantyClaims"),
    status: warrantyClaimStatusValidator,
    diagnosis: v.optional(v.string()),
    resolution: v.optional(v.string()),
    repairType: v.optional(v.union(v.literal("repair"), v.literal("replace"))),
    note: v.optional(v.string()),
  },
  handler: async (
    ctx,
    { id, status, diagnosis, resolution, repairType, note },
  ) => {
    const authed = await requireStaffAccess(ctx);
    const claim = await ctx.db.get(id);
    if (!claim) throw new ConvexError("المطالبة غير موجودة");

    // Employees may only act on claims assigned to them.
    if (
      authed.user.role !== "super_admin" &&
      authed.user.role !== "admin" &&
      claim.assignedTo !== authed.userId
    ) {
      throw new ConvexError(
        "غير مصرح — يمكنك معالجة المطالبات المسندة إليك فقط",
      );
    }

    const byName = authed.user.name ?? authed.user.email;
    const timeline = claim.timeline ?? [];
    const patch: Partial<Doc<"warrantyClaims">> = {
      status,
      timeline: [
        ...timeline,
        { status, at: Date.now(), byName, note: note?.trim() || undefined },
      ],
    };
    if (diagnosis !== undefined) patch.diagnosis = diagnosis.trim() || undefined;
    if (resolution !== undefined) {
      patch.resolution = resolution.trim() || undefined;
    }
    if (repairType !== undefined) patch.repairType = repairType;

    await ctx.db.patch(id, patch);

    // Mirror the outcome onto the warranty timeline + status.
    const warranty = await ctx.db.get(claim.warrantyId);
    if (warranty) {
      const wTimeline = warranty.timeline ?? [];
      let wStatus: WarrantyStatus | undefined;
      let label = `claim_${status}`;
      if (status === "approved") label = "claim_approved";
      else if (status === "rejected") label = "claim_rejected";
      else if (status === "repaired") label = "claim_repaired";
      else if (status === "replaced") {
        label = "device_replaced";
        wStatus = "void"; // the old certificate is voided
      }

      await ctx.db.patch(claim.warrantyId, {
        timeline: [
          ...wTimeline,
          { status: label, at: Date.now(), byName, note: note?.trim() || undefined },
        ],
        ...(wStatus ? { status: wStatus } : {}),
      });
    }

    return { ok: true };
  },
});

/** Manage: assign a claim to a staff member (or unassign). */
export const assignClaim = mutation({
  args: {
    id: v.id("warrantyClaims"),
    assignedTo: v.optional(v.id("users")),
  },
  handler: async (ctx, { id, assignedTo }) => {
    const authed = await requireWarrantyManage(ctx);
    const claim = await ctx.db.get(id);
    if (!claim) throw new ConvexError("المطالبة غير موجودة");

    const assignedName = assignedTo
      ? await staffNameOf(ctx, assignedTo)
      : undefined;
    const byName = authed.user.name ?? authed.user.email;
    const timeline = claim.timeline ?? [];

    await ctx.db.patch(id, {
      assignedTo,
      assignedName,
      timeline: [
        ...timeline,
        {
          status: claim.status,
          at: Date.now(),
          byName,
          note: assignedTo
            ? `إسناد المطالبة إلى ${assignedName ?? "موظف"}`
            : "إلغاء الإسناد",
        },
      ],
    });
    return { ok: true };
  },
});

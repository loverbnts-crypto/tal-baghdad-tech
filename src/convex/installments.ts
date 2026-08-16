import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  installmentStatusValidator,
  type InstallmentStatus,
} from "./schema";
import { hasSectionAccess, isStaffRole, ROLES } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import { normalizePhone } from "./customers";
import {
  buildRateLimitError,
  countWithinWindow,
  isRateLimited,
  SUBMIT_RATE_MAX_PER_WINDOW,
  SUBMIT_RATE_WINDOW_MS,
} from "./rateLimit";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

export const DEFAULT_INSTALLMENT_START = 1000;

/** Supported installment durations (months). */
export const INSTALLMENT_MONTHS = [6, 12, 18, 24] as const;

/** Interest-free monthly payment for a price, down payment and duration. */
export function computeMonthlyPayment(
  price: number,
  downPayment: number,
  months: number,
): number {
  const remaining = Math.max(0, price - downPayment);
  return Math.ceil(remaining / Math.max(1, months));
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

/** Throws unless the caller may manage installment requests (Super Admin / Admin). */
async function requireInstallmentsManageAccess(ctx: Ctx) {
  const authed = await requireStaffAccess(ctx);
  if (!hasSectionAccess(authed.user.role, "installments") && authed.user.role !== ROLES.SUPER_ADMIN) {
    throw new ConvexError("غير مصرح — صلاحية التقسيط غير متاحة لدورك");
  }
  // Employees may view assigned requests only — never mutate them.
  if (authed.user.role === ROLES.EMPLOYEE) {
    throw new ConvexError("غير مصرح — الموظف لا يملك صلاحية تعديل طلبات التقسيط");
  }
  return authed;
}

/** Whether a staff member may see a given request (employees: assigned only). */
function canView(userRole: string | undefined, userId: string, req: { assignedTo?: string | undefined }): boolean {
  if (userRole === ROLES.EMPLOYEE) {
    return req.assignedTo === userId;
  }
  return userRole === ROLES.SUPER_ADMIN || userRole === ROLES.ADMIN || userRole === ROLES.EMPLOYEE;
}

/** Push a status event onto the request timeline (avoid dup consecutive). */
async function pushStatusEvent(
  ctx: MutationCtx,
  id: string,
  status: InstallmentStatus,
  note?: string,
) {
  const req = await ctx.db.get(id as Doc<"installmentRequests">["_id"]);
  if (!req) return;
  const history = req.statusHistory ?? [];
  const last = history[history.length - 1];
  if (last && last.status === status && !note) return;
  await ctx.db.patch(id as Doc<"installmentRequests">["_id"], {
    statusHistory: [...history, { status, at: Date.now(), note }],
  });
}

/* ------------------------------------------------------------------ */
/*  Public mutations (customer website)                                */
/* ------------------------------------------------------------------ */

/**
 * Public: submit an installment request from the customer website.
 * Guests are allowed (like checkout). Prices/down payment/months are taken
 * as-is (no storefront pricing exists for installments), the monthly payment
 * is computed server-side, a sequential request number is minted, and any
 * uploaded documents are resolved to permanent storage URLs.
 *
 * Uploads: the browser obtains upload URLs through the ticket-gated
 * `uploads.requestUploadTicket` + `uploads.generateUploadUrl` mutations
 * (src/convex/uploads.ts) — this mutation only accepts already-uploaded
 * storage ids.
 *
 * Rate limiting: before anything is written, the caller's recent requests
 * inside the sliding window are counted server-side (see rateLimit.ts). The
 * key is the normalized phone — the validated business identity stored on
 * every request (installment requests carry no userId column, so a signed-in
 * caller is identified by their phone, exactly like inquiries.create). Only
 * already-persisted requests count, so retrying after a validation error is
 * never penalized and the limit cannot be bypassed from the frontend.
 */
export const submit = mutation({
  args: {
    customer: v.object({
      fullName: v.string(),
      phone: v.string(),
      province: v.string(),
      city: v.string(),
      address: v.string(),
    }),
    financial: v.object({
      nationalId: v.string(),
      job: v.string(),
      monthlySalary: v.number(),
      employer: v.string(),
    }),
    installment: v.object({
      productId: v.optional(v.id("products")),
      productName: v.string(),
      productPrice: v.number(),
      downPayment: v.number(),
      months: v.number(),
    }),
    notes: v.optional(v.string()),
    documentFiles: v.optional(
      v.array(
        v.object({
          storageId: v.string(),
          name: v.string(),
        }),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const fullName = args.customer.fullName.trim();
    const phone = normalizePhone(args.customer.phone);
    const province = args.customer.province.trim();
    const city = args.customer.city.trim();
    const address = args.customer.address.trim();
    const nationalId = args.financial.nationalId.trim();
    const job = args.financial.job.trim();
    const employer = args.financial.employer.trim();
    const productName = args.installment.productName.trim();
    const price = args.installment.productPrice;
    const downPayment = args.installment.downPayment;
    const months = args.installment.months;

    if (!fullName) throw new ConvexError("يرجى إدخال الاسم الكامل");
    if (!/^0\d{9,10}$/.test(phone)) {
      throw new ConvexError("يرجى إدخال رقم هاتف صحيح (مثال: 07701234567)");
    }
    if (!province) throw new ConvexError("يرجى اختيار المحافظة");
    if (!city) throw new ConvexError("يرجى إدخال المدينة أو القضاء");
    if (!address) throw new ConvexError("يرجى إدخال العنوان");
    if (!nationalId) throw new ConvexError("يرجى إدخال رقم الهوية الوطنية");
    if (!job) throw new ConvexError("يرجى إدخال الوظيفة");
    if (!employer) throw new ConvexError("يرجى إدخال جهة العمل");
    if (!productName) throw new ConvexError("يرجى اختيار المنتج");
    if (!Number.isFinite(price) || price <= 0) {
      throw new ConvexError("يرجى إدخال سعر المنتج");
    }
    if (downPayment < 0 || downPayment > price) {
      throw new ConvexError("الدفعة الأولى يجب أن تكون بين 0 وسعر المنتج");
    }
    if (!(INSTALLMENT_MONTHS as readonly number[]).includes(months)) {
      throw new ConvexError("مدة التقسيط يجب أن تكون 6 أو 12 أو 18 أو 24 شهراً");
    }

    // ---- rate limit: protect submission from scripted flooding ----------
    // Same server-side mechanism as orders/inquiries (rateLimit.ts): count
    // ALREADY-PERSISTED requests for this identity inside the sliding window
    // via the existing by_phone index (no schema change). Failed validation
    // attempts above never consume quota, and the decision depends only on
    // database state — editing frontend values cannot bypass it.
    const recentRequests = await ctx.db
      .query("installmentRequests")
      .withIndex("by_phone", (q) => q.eq("customer.phone", phone))
      .order("desc")
      .take(50);
    const requestsInWindow = countWithinWindow(
      recentRequests.map((r) => r._creationTime),
      Date.now(),
      SUBMIT_RATE_WINDOW_MS,
    );
    if (isRateLimited(requestsInWindow, SUBMIT_RATE_MAX_PER_WINDOW)) {
      throw new ConvexError(buildRateLimitError("installment"));
    }

    const monthlyPayment = computeMonthlyPayment(price, downPayment, months);

    // Resolve uploaded documents to permanent URLs.
    const documents: Doc<"installmentRequests">["documents"] = [];
    for (const file of args.documentFiles ?? []) {
      const url = await ctx.storage.getUrl(file.storageId);
      if (url) {
        documents.push({
          storageId: file.storageId,
          url,
          name: file.name?.trim() || "مستند",
        });
      }
    }

    // Mint the sequential request number from the settings counter.
    let settings = await ctx.db.query("storeSettings").first();
    const next = (settings?.lastInstallmentNumber ?? DEFAULT_INSTALLMENT_START) + 1;
    if (settings) {
      await ctx.db.patch(settings._id, { lastInstallmentNumber: next });
    } else {
      await ctx.db.insert("storeSettings", {
        karbalaFee: 3000,
        otherFee: 7000,
        lastOrderNumber: 1000,
        lastInstallmentNumber: next,
      });
    }
    const requestNumber = `TB-INS-${next}`;

    const requestId = await ctx.db.insert("installmentRequests", {
      requestNumber,
      status: "pending",
      statusHistory: [{ status: "pending", at: Date.now() }],
      customer: { fullName, phone, province, city, address },
      financial: {
        nationalId,
        job,
        monthlySalary: args.financial.monthlySalary,
        employer,
      },
      installment: {
        productId: args.installment.productId,
        productName,
        productPrice: price,
        downPayment,
        months,
        monthlyPayment,
      },
      notes: args.notes?.trim() || undefined,
      documents,
    });

    return await ctx.db.get(requestId);
  },
});

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

/** Staff: installment requests with search + filters.
 *  Employees see only the requests assigned to them; admins see everything. */
export const list = query({
  args: {
    search: v.optional(v.string()),
    status: v.optional(installmentStatusValidator),
    province: v.optional(v.string()),
    assignedTo: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const { userId, user } = await requireStaffAccess(ctx);

    const all = await ctx.db.query("installmentRequests").order("desc").take(500);
    const q = (args.search ?? "").trim().toLowerCase();

    const filtered = all.filter((r) => {
      if (user.role === ROLES.EMPLOYEE && r.assignedTo !== userId) return false;
      if (args.status && r.status !== args.status) return false;
      if (args.province && r.customer.province !== args.province) return false;
      if (args.assignedTo && r.assignedTo !== args.assignedTo) return false;
      if (q) {
        const hay = `${r.requestNumber} ${r.customer.fullName} ${r.customer.phone} ${r.installment.productName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Staff users for the assignment filter / employee column.
    const staffUsers = await ctx.db.query("users").take(200);
    const staff = staffUsers
      .filter((u) => isStaffRole(u.role))
      .map((u) => ({
        _id: u._id,
        name: u.name ?? u.email ?? "موظف",
        role: u.role,
      }));

    const provinces = [
      ...new Set(all.map((r) => r.customer.province).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b, "ar"));

    return { requests: filtered, staff, provinces };
  },
});

/** Staff: one installment request by id (employees: assigned only). */
export const get = query({
  args: { id: v.id("installmentRequests") },
  handler: async (ctx, { id }) => {
    const { userId, user } = await requireStaffAccess(ctx);
    const request = await ctx.db.get(id);
    if (!request) throw new ConvexError("طلب التقسيط غير موجود");
    if (user.role === ROLES.EMPLOYEE && request.assignedTo !== userId) {
      throw new ConvexError("غير مصرح — هذا الطلب غير مسند إليك");
    }
    return request;
  },
});

/** Staff: status counters — powers the sidebar badge & overview stats. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    const { userId, user } = await requireStaffAccess(ctx);
    const all = await ctx.db.query("installmentRequests").take(500);
    const visible =
      user.role === ROLES.EMPLOYEE
        ? all.filter((r) => r.assignedTo === userId)
        : all;

    const byStatus: Record<InstallmentStatus, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      completed: 0,
      needs_docs: 0,
    };
    for (const r of visible) byStatus[r.status] += 1;

    return {
      total: visible.length,
      pending: byStatus.pending,
      byStatus,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Staff mutations                                                    */
/* ------------------------------------------------------------------ */

/** Admin: change the status of a request (approve / reject / needs docs / complete). */
export const updateStatus = mutation({
  args: {
    id: v.id("installmentRequests"),
    status: installmentStatusValidator,
    note: v.optional(v.string()),
  },
  handler: async (ctx, { id, status, note }) => {
    await requireInstallmentsManageAccess(ctx);
    const request = await ctx.db.get(id);
    if (!request) throw new ConvexError("طلب التقسيط غير موجود");

    await ctx.db.patch(id, { status });
    await pushStatusEvent(ctx, id, status, note?.trim() || undefined);
    return { ok: true, requestNumber: request.requestNumber, status };
  },
});

/** Admin: save private internal notes about a request. */
export const updateInternalNotes = mutation({
  args: {
    id: v.id("installmentRequests"),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, notes }) => {
    await requireInstallmentsManageAccess(ctx);
    const request = await ctx.db.get(id);
    if (!request) throw new ConvexError("طلب التقسيط غير موجود");
    await ctx.db.patch(id, { internalNotes: notes?.trim() || undefined });
    return { ok: true };
  },
});

/** Admin: assign a request to a staff member (employee). */
export const assign = mutation({
  args: {
    id: v.id("installmentRequests"),
    assignedTo: v.optional(v.id("users")),
  },
  handler: async (ctx, { id, assignedTo }) => {
    await requireInstallmentsManageAccess(ctx);
    const request = await ctx.db.get(id);
    if (!request) throw new ConvexError("طلب التقسيط غير موجود");
    await ctx.db.patch(id, { assignedTo });
    return { ok: true };
  },
});

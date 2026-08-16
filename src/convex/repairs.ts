import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { repairStatusValidator, type RepairStatus } from "./schema";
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

export const DEFAULT_REPAIR_START = 1000;

/** How long before the shop responds to a new repair request (hours). */
export const ESTIMATED_RESPONSE_HOURS = 24;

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

/** Throws unless the caller may manage repairs (Super Admin / Admin). */
async function requireRepairsManageAccess(ctx: Ctx) {
  const authed = await requireStaffAccess(ctx);
  if (!hasSectionAccess(authed.user.role, "repairs") && authed.user.role !== ROLES.SUPER_ADMIN) {
    throw new ConvexError("غير مصرح — صلاحية الصيانة غير متاحة لدورك");
  }
  // Employees may view assigned repairs only — never mutate them.
  if (authed.user.role === ROLES.EMPLOYEE) {
    throw new ConvexError("غير مصرح — الموظف لا يملك صلاحية تعديل طلبات الصيانة");
  }
  return authed;
}

/** Push a status event onto the repair timeline (with employee + note). */
async function pushStatusEvent(
  ctx: MutationCtx,
  id: string,
  status: RepairStatus,
  by: string | undefined,
  byName: string | undefined,
  note?: string,
) {
  const repair = await ctx.db.get(id as Doc<"repairRequests">["_id"]);
  if (!repair) return;
  const history = repair.statusHistory ?? [];
  const last = history[history.length - 1];
  if (last && last.status === status && !note) return;
  await ctx.db.patch(id as Doc<"repairRequests">["_id"], {
    statusHistory: [
      ...history,
      {
        status,
        at: Date.now(),
        by: by as Doc<"users">["_id"] | undefined,
        byName,
        note: note?.trim() || undefined,
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/*  Public mutations (customer website)                                */
/* ------------------------------------------------------------------ */

/**
 * Public: submit a repair request from the customer website (guests allowed).
 * A sequential request number is minted, uploaded images are resolved to
 * permanent storage URLs, and the request starts in the "received" status.
 *
 * Uploads: the browser obtains upload URLs through the ticket-gated
 * `uploads.requestUploadTicket` + `uploads.generateUploadUrl` mutations
 * (src/convex/uploads.ts) — this mutation only accepts already-uploaded
 * storage ids.
 *
 * Rate limiting: before anything is written, the caller's recent requests
 * inside the sliding window are counted server-side (see rateLimit.ts). The
 * key is the normalized phone — the validated business identity stored on
 * every request (repair requests carry no userId column, so a signed-in
 * caller is identified by their phone, exactly like inquiries.create). Only
 * already-persisted requests count, so retrying after a validation error is
 * never penalized and the limit cannot be bypassed from the frontend.
 */
export const submit = mutation({
  args: {
    customer: v.object({
      fullName: v.string(),
      phone: v.string(),
      altPhone: v.optional(v.string()),
      governorate: v.string(),
      city: v.string(),
      address: v.string(),
      preferredContact: v.optional(v.string()),
      preferredPickup: v.optional(v.string()),
      preferredDate: v.optional(v.string()),
    }),
    device: v.object({
      type: v.string(),
      brand: v.string(),
      model: v.string(),
      color: v.optional(v.string()),
      serial: v.optional(v.string()),
      imei: v.optional(v.string()),
      warrantyStatus: v.optional(v.string()),
      purchaseDate: v.optional(v.string()),
    }),
    problem: v.object({
      category: v.string(),
      description: v.string(),
      accessories: v.optional(v.array(v.string())),
    }),
    notes: v.optional(v.string()),
    imageFiles: v.optional(
      v.array(
        v.object({
          storageId: v.string(),
          name: v.string(),
          type: v.string(), // device | damage | invoice
        }),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const fullName = args.customer.fullName.trim();
    const phone = normalizePhone(args.customer.phone);
    const governorate = args.customer.governorate.trim();
    const city = args.customer.city.trim();
    const address = args.customer.address.trim();
    const deviceType = args.device.type.trim();
    const brand = args.device.brand.trim();
    const model = args.device.model.trim();
    const category = args.problem.category.trim();
    const description = args.problem.description.trim();

    if (!fullName) throw new ConvexError("يرجى إدخال الاسم الكامل");
    if (!/^0\d{9,10}$/.test(phone)) {
      throw new ConvexError("يرجى إدخال رقم هاتف صحيح (مثال: 07701234567)");
    }
    if (!governorate) throw new ConvexError("يرجى اختيار المحافظة");
    if (!city) throw new ConvexError("يرجى إدخال المدينة أو القضاء");
    if (!address) throw new ConvexError("يرجى إدخال العنوان");
    if (!deviceType) throw new ConvexError("يرجى اختيار نوع الجهاز");
    if (!brand) throw new ConvexError("يرجى إدخال ماركة الجهاز");
    if (!model) throw new ConvexError("يرجى إدخال موديل الجهاز");
    if (!category) throw new ConvexError("يرجى اختيار تصنيف المشكلة");
    if (description.length < 10) {
      throw new ConvexError("يرجى وصف المشكلة بالتفصيل (10 أحرف على الأقل)");
    }

    // ---- rate limit: protect submission from scripted flooding ----------
    // Same server-side mechanism as orders/inquiries (rateLimit.ts): count
    // ALREADY-PERSISTED requests for this identity inside the sliding window
    // via the existing by_phone index (no schema change). Failed validation
    // attempts above never consume quota, and the decision depends only on
    // database state — editing frontend values cannot bypass it.
    const recentRequests = await ctx.db
      .query("repairRequests")
      .withIndex("by_phone", (q) => q.eq("customer.phone", phone))
      .order("desc")
      .take(50);
    const requestsInWindow = countWithinWindow(
      recentRequests.map((r) => r._creationTime),
      Date.now(),
      SUBMIT_RATE_WINDOW_MS,
    );
    if (isRateLimited(requestsInWindow, SUBMIT_RATE_MAX_PER_WINDOW)) {
      throw new ConvexError(buildRateLimitError("repair"));
    }

    // Resolve uploaded images to permanent URLs.
    const images: Doc<"repairRequests">["images"] = [];
    for (const file of args.imageFiles ?? []) {
      const url = await ctx.storage.getUrl(file.storageId);
      if (url) {
        images.push({
          storageId: file.storageId,
          url,
          name: file.name?.trim() || "صورة",
          type: file.type || "device",
        });
      }
    }

    // Mint the sequential repair number from the settings counter.
    let settings = await ctx.db.query("storeSettings").first();
    const next = (settings?.lastRepairNumber ?? DEFAULT_REPAIR_START) + 1;
    if (settings) {
      await ctx.db.patch(settings._id, { lastRepairNumber: next });
    } else {
      await ctx.db.insert("storeSettings", {
        karbalaFee: 3000,
        otherFee: 7000,
        lastOrderNumber: 1000,
        lastRepairNumber: next,
      });
    }
    const requestNumber = `TB-RPR-${next}`;

    const repairId = await ctx.db.insert("repairRequests", {
      requestNumber,
      status: "received",
      statusHistory: [{ status: "received", at: Date.now() }],
      customer: {
        fullName,
        phone,
        altPhone: args.customer.altPhone?.trim() || undefined,
        governorate,
        city,
        address,
        preferredContact: args.customer.preferredContact?.trim() || undefined,
        preferredPickup: args.customer.preferredPickup?.trim() || undefined,
        preferredDate: args.customer.preferredDate?.trim() || undefined,
      },
      device: {
        type: deviceType,
        brand,
        model,
        color: args.device.color?.trim() || undefined,
        serial: args.device.serial?.trim() || undefined,
        imei: args.device.imei?.trim() || undefined,
        warrantyStatus: args.device.warrantyStatus?.trim() || undefined,
        purchaseDate: args.device.purchaseDate?.trim() || undefined,
      },
      problem: {
        category,
        description,
        accessories: (args.problem.accessories ?? []).filter(Boolean),
      },
      notes: args.notes?.trim() || undefined,
      images,
    });

    return await ctx.db.get(repairId);
  },
});

/* ------------------------------------------------------------------ */
/*  Public queries — customer tracking                                 */
/* ------------------------------------------------------------------ */

/** Public: live repair tracking by request number + phone (no auth). */
export const track = query({
  args: {
    requestNumber: v.string(),
    phone: v.string(),
  },
  handler: async (ctx, { requestNumber, phone }) => {
    const normalized = normalizePhone(phone);
    const repair = await ctx.db
      .query("repairRequests")
      .withIndex("by_requestNumber", (q) => q.eq("requestNumber", requestNumber.trim()))
      .first();
    if (!repair || repair.customer.phone !== normalized) {
      return null;
    }
    return repair;
  },
});

/* ------------------------------------------------------------------ */
/*  Staff queries                                                      */
/* ------------------------------------------------------------------ */

/** Staff: repair requests with search + filters.
 *  Employees see only repairs assigned to them; admins see everything. */
export const list = query({
  args: {
    search: v.optional(v.string()),
    status: v.optional(repairStatusValidator),
    technicianId: v.optional(v.id("users")),
    deviceType: v.optional(v.string()),
    brand: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, user } = await requireStaffAccess(ctx);

    const all = await ctx.db.query("repairRequests").order("desc").take(500);
    const q = (args.search ?? "").trim().toLowerCase();

    const filtered = all.filter((r) => {
      if (user.role === ROLES.EMPLOYEE && r.technicianId !== userId) return false;
      if (args.status && r.status !== args.status) return false;
      if (args.technicianId && r.technicianId !== args.technicianId) return false;
      if (args.deviceType && r.device.type !== args.deviceType) return false;
      if (args.brand && r.device.brand !== args.brand) return false;
      if (q) {
        const hay = `${r.requestNumber} ${r.customer.fullName} ${r.customer.phone} ${r.device.type} ${r.device.brand} ${r.device.model} ${r.device.imei ?? ""} ${r.device.serial ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Staff users for the technician filter / column.
    const staffUsers = await ctx.db.query("users").take(200);
    const staff = staffUsers
      .filter((u) => isStaffRole(u.role))
      .map((u) => ({
        _id: u._id,
        name: u.name ?? u.email ?? "موظف",
        role: u.role,
      }));

    const brands = [
      ...new Set(all.map((r) => r.device.brand).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b, "ar"));
    const deviceTypes = [
      ...new Set(all.map((r) => r.device.type).filter(Boolean)),
    ];

    return { repairs: filtered, staff, brands, deviceTypes };
  },
});

/** Staff: one repair request by id (employees: assigned only). */
export const get = query({
  args: { id: v.id("repairRequests") },
  handler: async (ctx, { id }) => {
    const { userId, user } = await requireStaffAccess(ctx);
    const repair = await ctx.db.get(id);
    if (!repair) throw new ConvexError("طلب الصيانة غير موجود");
    if (user.role === ROLES.EMPLOYEE && repair.technicianId !== userId) {
      throw new ConvexError("غير مصرح — هذه الصيانة غير مسندة إليك");
    }
    return repair;
  },
});

/** Staff: status counters — powers the sidebar badge & dashboard cards. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    const { userId, user } = await requireStaffAccess(ctx);
    const all = await ctx.db.query("repairRequests").take(500);
    const visible =
      user.role === ROLES.EMPLOYEE
        ? all.filter((r) => r.technicianId === userId)
        : all;

    const byStatus: Record<RepairStatus, number> = {
      received: 0,
      waiting_inspection: 0,
      inspection_complete: 0,
      waiting_approval: 0,
      waiting_parts: 0,
      under_repair: 0,
      quality_check: 0,
      ready_pickup: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const r of visible) byStatus[r.status] += 1;

    return {
      total: visible.length,
      received: byStatus.received,
      byStatus,
    };
  },
});

/** Staff: analytics for the repairs module — brands, problems, timing, revenue, technicians. */
export const reports = query({
  args: {},
  handler: async (ctx) => {
    const { userId, user } = await requireStaffAccess(ctx);
    const all = await ctx.db.query("repairRequests").take(1000);
    const visible =
      user.role === ROLES.EMPLOYEE
        ? all.filter((r) => r.technicianId === userId)
        : all;

    // Most repaired brands
    const brandCounts = new Map<string, number>();
    for (const r of visible) {
      const b = r.device.brand.trim();
      if (b) brandCounts.set(b, (brandCounts.get(b) ?? 0) + 1);
    }
    const topBrands = [...brandCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([brand, count]) => ({ brand, count }));

    // Most common problems
    const problemCounts = new Map<string, number>();
    for (const r of visible) {
      const c = r.problem.category.trim();
      if (c) problemCounts.set(c, (problemCounts.get(c) ?? 0) + 1);
    }
    const topProblems = [...problemCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([category, count]) => ({ category, count }));

    // Average repair time (assigned → delivered, in days)
    const durations: number[] = [];
    for (const r of visible) {
      if (r.assignedAt && r.completedAt && r.completedAt > r.assignedAt) {
        durations.push((r.completedAt - r.assignedAt) / 86_400_000);
      }
    }
    const averageRepairDays =
      durations.length > 0
        ? durations.reduce((a, b) => a + b, 0) / durations.length
        : 0;

    // Revenue from repairs (delivered + finalCost)
    const revenue = visible
      .filter((r) => r.status === "delivered" && r.finalCost)
      .reduce((sum, r) => sum + (r.finalCost ?? 0), 0);

    // Technician performance
    const techStats = new Map<string, { name: string; count: number; revenue: number }>();
    for (const r of visible) {
      const techId = r.technicianId?.toString() ?? "unassigned";
      const entry = techStats.get(techId) ?? {
        name: r.technicianName ?? "بدون فني",
        count: 0,
        revenue: 0,
      };
      entry.count += 1;
      if (r.status === "delivered" && r.finalCost) entry.revenue += r.finalCost;
      techStats.set(techId, entry);
    }
    const technicianPerformance = [...techStats.entries()]
      .map(([id, value]) => ({ id, ...value }))
      .sort((a, b) => b.count - a.count);

    return {
      total: visible.length,
      topBrands,
      topProblems,
      averageRepairDays,
      revenue,
      technicianPerformance,
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Staff mutations                                                    */
/* ------------------------------------------------------------------ */

/** Admin: change the repair status (records timestamp + employee + note). */
export const updateStatus = mutation({
  args: {
    id: v.id("repairRequests"),
    status: repairStatusValidator,
    note: v.optional(v.string()),
  },
  handler: async (ctx, { id, status, note }) => {
    const authed = await requireRepairsManageAccess(ctx);
    const repair = await ctx.db.get(id);
    if (!repair) throw new ConvexError("طلب الصيانة غير موجود");

    const byName =
      authed.user.name ?? authed.user.email ?? "موظف";

    await ctx.db.patch(id, {
      status,
      ...(status === "delivered" ? { completedAt: Date.now() } : {}),
    });
    await pushStatusEvent(ctx, id, status, authed.userId, byName, note?.trim() || undefined);
    return { ok: true, requestNumber: repair.requestNumber, status };
  },
});

/** Admin: assign a technician (staff member) to a repair. */
export const assignTechnician = mutation({
  args: {
    id: v.id("repairRequests"),
    technicianId: v.optional(v.id("users")),
  },
  handler: async (ctx, { id, technicianId }) => {
    const authed = await requireRepairsManageAccess(ctx);
    const repair = await ctx.db.get(id);
    if (!repair) throw new ConvexError("طلب الصيانة غير موجود");

    let technicianName: string | undefined;
    if (technicianId) {
      const tech = await ctx.db.get(technicianId);
      technicianName = tech ? (tech.name ?? tech.email ?? "فني") : undefined;
    }

    await ctx.db.patch(id, {
      technicianId,
      technicianName,
      // Assigned date changes when a technician is (re)assigned; completedAt
      // keeps the delivery time for duration calculation.
      assignedAt: Date.now(),
    });
    await pushStatusEvent(
      ctx,
      id,
      repair.status,
      authed.userId,
      authed.user.name ?? authed.user.email ?? "موظف",
      technicianName
        ? `إسناد الصيانة إلى الفني: ${technicianName}`
        : "إلغاء إسناد الفني",
    );
    return { ok: true };
  },
});

/** Admin: update technician notes + internal notes. */
export const updateNotes = mutation({
  args: {
    id: v.id("repairRequests"),
    technicianNotes: v.optional(v.string()),
    internalNotes: v.optional(v.string()),
  },
  handler: async (ctx, { id, technicianNotes, internalNotes }) => {
    await requireRepairsManageAccess(ctx);
    const repair = await ctx.db.get(id);
    if (!repair) throw new ConvexError("طلب الصيانة غير موجود");
    await ctx.db.patch(id, {
      technicianNotes: technicianNotes?.trim() || undefined,
      internalNotes: internalNotes?.trim() || undefined,
    });
    return { ok: true };
  },
});

/** Admin: save the cost breakdown (parts, labor) and estimated/final totals. */
export const updateCost = mutation({
  args: {
    id: v.id("repairRequests"),
    partsUsed: v.optional(
      v.array(
        v.object({
          name: v.string(),
          quantity: v.number(),
          unitPrice: v.number(),
        }),
      ),
    ),
    laborCost: v.optional(v.number()),
    estimatedCost: v.optional(v.number()),
  },
  handler: async (ctx, { id, partsUsed, laborCost, estimatedCost }) => {
    await requireRepairsManageAccess(ctx);
    const repair = await ctx.db.get(id);
    if (!repair) throw new ConvexError("طلب الصيانة غير موجود");

    const parts = (partsUsed ?? [])
      .filter((p) => p.name?.trim() && p.quantity > 0 && p.unitPrice >= 0)
      .map((p) => ({
        name: p.name.trim(),
        quantity: Math.floor(p.quantity),
        unitPrice: Math.round(p.unitPrice),
      }));
    const partsTotal = parts.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0);
    const labor = Math.max(0, Math.round(laborCost ?? 0));

    const costBreakdown = [
      ...(labor > 0 ? [{ label: "أجر الصيانة", amount: labor }] : []),
      ...parts.map((p) => ({
        label: `قطعة: ${p.name} × ${p.quantity}`,
        amount: p.quantity * p.unitPrice,
      })),
    ];

    await ctx.db.patch(id, {
      partsUsed: parts,
      costBreakdown,
      estimatedCost: Math.max(0, Math.round(estimatedCost ?? partsTotal + labor)),
    });
    return { ok: true };
  },
});

/** Admin: set the final invoice total (usually when the repair is complete). */
export const setFinalCost = mutation({
  args: {
    id: v.id("repairRequests"),
    finalCost: v.number(),
  },
  handler: async (ctx, { id, finalCost }) => {
    await requireRepairsManageAccess(ctx);
    const repair = await ctx.db.get(id);
    if (!repair) throw new ConvexError("طلب الصيانة غير موجود");
    await ctx.db.patch(id, { finalCost: Math.max(0, Math.round(finalCost)) });
    return { ok: true };
  },
});

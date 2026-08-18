/**
 * warranties/warranties.service.ts — warranty certificates + claims.
 *
 * The public lookup enforces the ownership rule tested by
 * src/scripts/verify-warranty-lookup.ts + run-policy-tests.js:
 *
 *   - warrantyNumber ALONE is NEVER enough to reveal a certificate. The
 *     caller must ALSO prove the EXACT phone stored on the certificate
 *     (normalized). Anything else (missing/blank/wrong phone) is treated
 *     exactly like "not found" — no data leaks, even though warranty numbers
 *     are sequential and guessable.
 *   - Alternative path: phone + invoiceNumber (both required, phone exact).
 *
 * Staff claim workflow mirrors src/convex/warranties.ts: employees may only
 * process claims ASSIGNED to them; admin/super_admin may act on any claim.
 */
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import { badRequest, forbidden, notFound } from "../common/errors.js";
import { normalizeOrderPhone } from "../common/phones.js";
import { nextSequenceNumber } from "../common/numbers.js";
import type { PoolClient } from "pg";

export type WarrantyStatus = "active" | "expiring_soon" | "expired" | "void";
export type ClaimStatus = "pending" | "approved" | "rejected" | "repaired" | "replaced" | "closed";

const DAY_MS = 86_400_000;
const EXPIRING_SOON_DAYS = 30;
export const DEFAULT_WARRANTY_TERMS =
  "يشمل الضمان عيوب التصنيع وقطع الغيار وفق شروط الشركة المصنعة. لا يشمل الضمان الكسر، الأضرار الناتجة عن سوء الاستخدام، دخول الماء، أو فتح الجهاز خارج مراكز الصيانة المعتمدة. يبدأ سريان الضمان من تاريخ الاستلام.";

export interface WarrantyApi {
  id: string;
  warrantyNumber: string;
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  productId: string;
  productName: string;
  brand: string | null;
  serialNumber: string | null;
  customerName: string;
  customerPhone: string;
  purchaseDate: number;
  warrantyStartDate: number;
  warrantyEndDate: number;
  warrantyMonths: number;
  status: WarrantyStatus;
  terms: string | null;
  timeline: unknown;
  notes: string | null;
}

export interface ClaimApi {
  id: string;
  claimNumber: string;
  warrantyId: string;
  warrantyNumber: string;
  status: ClaimStatus;
  issue: string;
  diagnosis: string | null;
  resolution: string | null;
  repairType: "repair" | "replace" | null;
  assignedTo: string | null;
  assignedName: string | null;
  timeline: unknown;
  notes: string | null;
}

export interface WarrantyStats {
  total: number;
  active: number;
  expiringSoon: number;
  expired: number;
  voidCount: number;
  claimsTotal: number;
  pendingClaims: number;
  byClaimStatus: Record<string, number>;
}

/** Fresh status derived from the certificate dates (void wins; never stale). */
export function warrantyStatusOf(warranty: { status: string; warranty_end_date: number }): WarrantyStatus {
  if (warranty.status === "void") return "void";
  const now = Date.now();
  if (now > warranty.warranty_end_date) return "expired";
  if (warranty.warranty_end_date - now <= EXPIRING_SOON_DAYS * DAY_MS) return "expiring_soon";
  return "active";
}

/** Ownership rule — the exact logic from src/convex/warrantyAccess.ts. */
export function canViewWarranty(
  warranty: { warranty_number: string; customer_phone: string; invoice_number: string },
  rawNumber: string | undefined,
  rawPhone: string | undefined,
  rawInvoice: string | undefined,
): boolean {
  const normalizedPhone = normalizeOrderPhone(rawPhone ?? "");
  const num = (rawNumber ?? "").trim().toUpperCase();
  if (num) {
    return normalizedPhone.length > 0 && num === warranty.warranty_number && warranty.customer_phone === normalizedPhone;
  }
  const invoice = (rawInvoice ?? "").trim().toUpperCase();
  return normalizedPhone.length > 0 && invoice.length > 0 && warranty.customer_phone === normalizedPhone && warranty.invoice_number === invoice;
}

export interface WarrantiesService {
  lookup(args: { warrantyNumber?: string; phone: string; invoiceNumber?: string }): Promise<{ warranty: WarrantyApi; claims: ClaimApi[] }>;
  list(opts: { search?: string; status?: WarrantyStatus; brand?: string; offset: number; limit: number }): Promise<{ rows: WarrantyApi[]; total: number; brands: string[] }>;
  stats(): Promise<WarrantyStats>;
  getById(id: string): Promise<{ warranty: WarrantyApi; claims: ClaimApi[] }>;
  updateWarrantyInfo(id: string, patch: { serialNumber?: string; notes?: string; terms?: string }, actorUserId: string | null): Promise<void>;
  createClaim(warrantyId: string, issue: string, assignedTo: string | null, actorUserId: string | null): Promise<{ claimNumber: string }>;
  updateClaimStatus(id: string, patch: { status: ClaimStatus; diagnosis?: string; resolution?: string; repairType?: "repair" | "replace"; note?: string }, actorUserId: string | null, actorRole: string): Promise<void>;
  assignClaim(id: string, assignedTo: string | null, actorUserId: string | null): Promise<void>;
}

interface WarrantyDbRow {
  id: string;
  warranty_number: string;
  order_id: string;
  order_number: string;
  invoice_number: string;
  product_id: string;
  product_name: string;
  brand: string | null;
  serial_number: string | null;
  customer_name: string;
  customer_phone: string;
  purchase_date: number;
  warranty_start_date: number;
  warranty_end_date: number;
  warranty_months: number;
  status: string;
  terms: string | null;
  timeline: unknown;
  notes: string | null;
}

interface ClaimDbRow {
  id: string;
  claim_number: string;
  warranty_id: string;
  warranty_number: string;
  status: ClaimStatus;
  issue: string;
  diagnosis: string | null;
  resolution: string | null;
  repair_type: "repair" | "replace" | null;
  assigned_to: string | null;
  assigned_name: string | null;
  timeline: unknown;
  notes: string | null;
}

const WARRANTY_SELECT = `id, warranty_number, order_id, order_number, invoice_number, product_id, product_name, brand,
  serial_number, customer_name, customer_phone, purchase_date, warranty_start_date,
  warranty_end_date, warranty_months, status, terms, timeline, notes`;

const CLAIM_SELECT = `id, claim_number, warranty_id, warranty_number, status, issue, diagnosis, resolution,
  repair_type, assigned_to, assigned_name, timeline, notes`;

export function createWarrantiesService(db: Db): WarrantiesService {
  const warrantyRow = (r: Record<string, unknown>): WarrantyApi => {
    const row = apiRows<WarrantyDbRow>([r])[0]!;
    return {
      id: row.id,
      warrantyNumber: row.warranty_number,
      orderId: row.order_id,
      orderNumber: row.order_number,
      invoiceNumber: row.invoice_number,
      productId: row.product_id,
      productName: row.product_name,
      brand: row.brand,
      serialNumber: row.serial_number,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      purchaseDate: row.purchase_date,
      warrantyStartDate: row.warranty_start_date,
      warrantyEndDate: row.warranty_end_date,
      warrantyMonths: row.warranty_months,
      status: warrantyStatusOf(row),
      terms: row.terms,
      timeline: row.timeline,
      notes: row.notes,
    };
  };

  const claimRow = (r: Record<string, unknown>): ClaimApi => {
    const row = apiRows<ClaimDbRow>([r])[0]!;
    return {
      id: row.id,
      claimNumber: row.claim_number,
      warrantyId: row.warranty_id,
      warrantyNumber: row.warranty_number,
      status: row.status,
      issue: row.issue,
      diagnosis: row.diagnosis,
      resolution: row.resolution,
      repairType: row.repair_type,
      assignedTo: row.assigned_to,
      assignedName: row.assigned_name,
      timeline: row.timeline,
      notes: row.notes,
    };
  };

  const claimsFor = async (warrantyId: string): Promise<ClaimApi[]> => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT ${CLAIM_SELECT} FROM warranty_claims WHERE warranty_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 50`,
      [warrantyId],
    );
    return rows.map(claimRow);
  };

  const loadWarrantyById = async (id: string): Promise<WarrantyApi | null> => {
    const rows = await db.query<Record<string, unknown>>(`SELECT ${WARRANTY_SELECT} FROM warranties WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return rows[0] ? warrantyRow(rows[0]) : null;
  };

  return {
    async lookup({ warrantyNumber, phone, invoiceNumber }) {
      let warranty: WarrantyApi | null = null;
      const num = (warrantyNumber ?? "").trim().toUpperCase();

      if (num) {
        const rows = await db.query<Record<string, unknown>>(`SELECT ${WARRANTY_SELECT} FROM warranties WHERE warranty_number = $1 AND deleted_at IS NULL`, [num]);
        warranty = rows[0] ? warrantyRow(rows[0]) : null;
      } else {
        const p = normalizeOrderPhone(phone);
        const invoice = (invoiceNumber ?? "").trim().toUpperCase();
        if (p && invoice) {
          const rows = await db.query<Record<string, unknown>>(
            `SELECT ${WARRANTY_SELECT} FROM warranties WHERE customer_phone = $1 AND invoice_number = $2 AND deleted_at IS NULL
             ORDER BY created_at DESC LIMIT 1`,
            [p, invoice],
          );
          warranty = rows[0] ? warrantyRow(rows[0]) : null;
        }
      }

      // THE critical check: ownership must be proven. A certificate is NEVER
      // revealed by the warranty number alone — a missing/blank/wrong phone
      // is treated exactly like "not found" (no data leaks).
      if (!warranty) {
        throw notFound("لم يتم العثور على ضمان مطابق — تحقق من البيانات وأعد المحاولة", "warranty_not_found");
      }
      const owned = canViewWarranty(
        {
          warranty_number: warranty.warrantyNumber,
          customer_phone: warranty.customerPhone,
          invoice_number: warranty.invoiceNumber,
        },
        warrantyNumber,
        phone,
        invoiceNumber,
      );
      if (!owned) {
        throw notFound("لم يتم العثور على ضمان مطابق — تحقق من البيانات وأعد المحاولة", "warranty_not_found");
      }
      return { warranty, claims: await claimsFor(warranty.id) };
    },

    async list({ search, status, brand, offset, limit }) {
      const where: string[] = ["deleted_at IS NULL"];
      const params: unknown[] = [];
      if (brand) {
        params.push(brand);
        where.push(`brand = $${params.length}`);
      }
      if (search) {
        const q = search.trim();
        params.push(`%${q}%`);
        where.push(
          `(warranty_number ILIKE $${params.length} OR customer_name ILIKE $${params.length} OR customer_phone ILIKE $${params.length}
            OR serial_number ILIKE $${params.length} OR invoice_number ILIKE $${params.length} OR product_name ILIKE $${params.length})`,
        );
      }
      params.push(limit, offset);
      const whereSql = where.join(" AND ");
      const rows = await db.query<Record<string, unknown>>(
        `SELECT ${WARRANTY_SELECT} FROM warranties WHERE ${whereSql} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      const totalRows = await db.query<{ c: number }>(`SELECT count(*)::int AS c FROM warranties WHERE ${whereSql}`, params.slice(0, -2));
      const all = rows.map(warrantyRow);
      const filtered = status ? all.filter((w) => w.status === status) : all;
      const brandRows = await db.query<{ brand: string }>(`SELECT DISTINCT brand FROM warranties WHERE deleted_at IS NULL AND brand IS NOT NULL`);
      return {
        rows: filtered,
        total: totalRows[0]?.c ?? 0,
        brands: brandRows.map((r) => r.brand).sort((a, b) => a.localeCompare(b, "ar")),
      };
    },

    async stats() {
      const all = await db.query<{ status: string; warranty_end_date: number }>(
        `SELECT status, warranty_end_date FROM warranties WHERE deleted_at IS NULL`,
      );
      const fresh: Record<string, number> = { active: 0, expiring_soon: 0, expired: 0, void: 0 };
      for (const w of all) {
        const s = warrantyStatusOf(w);
        fresh[s] = (fresh[s] ?? 0) + 1;
      }
      const claims = await db.query<{ status: string; c: number }>(`SELECT status, count(*)::int AS c FROM warranty_claims WHERE deleted_at IS NULL GROUP BY status`);
      const byClaimStatus: Record<string, number> = { pending: 0, approved: 0, rejected: 0, repaired: 0, replaced: 0, closed: 0 };
      let claimsTotal = 0;
      for (const r of claims) {
        byClaimStatus[r.status] = r.c;
        claimsTotal += r.c;
      }
      return {
        total: all.length,
        active: fresh.active ?? 0,
        expiringSoon: fresh.expiring_soon ?? 0,
        expired: fresh.expired ?? 0,
        voidCount: fresh.void ?? 0,
        claimsTotal,
        pendingClaims: byClaimStatus.pending ?? 0,
        byClaimStatus,
      };
    },

    async getById(id) {
      const warranty = await loadWarrantyById(id);
      if (!warranty) throw notFound("الضمان غير موجود", "warranty_not_found");
      return { warranty, claims: await claimsFor(id) };
    },

    async updateWarrantyInfo(id, patch, actorUserId) {
      return db.txWithActor(actorUserId, async (client) => {
        const res = await client.query<{ id: string; timeline: unknown }>(`SELECT id, timeline FROM warranties WHERE id = $1 AND deleted_at IS NULL`, [id]);
        const warranty = res.rows[0];
        if (!warranty) throw notFound("الضمان غير موجود", "warranty_not_found");
        const timeline = Array.isArray(warranty.timeline) ? warranty.timeline : [];
        const byName = (await client.query<{ name: string | null; email: string | null }>(`SELECT name, email FROM users WHERE id = $1`, [actorUserId])).rows[0];
        const actorName = byName?.name ?? byName?.email ?? "موظف";
        const newTimeline = [...timeline, { status: "updated", at: Date.now(), byName: actorName, note: patch.serialNumber !== undefined ? "تحديث الرقم التسلسلي / IMEI" : "تحديث الملاحظات" }];
        await client.query(
          `UPDATE warranties SET serial_number = COALESCE($2, serial_number), notes = COALESCE($3, notes),
                  terms = COALESCE($4, terms), timeline = $5::jsonb
           WHERE id = $1`,
          [id, patch.serialNumber?.trim() || null, patch.notes?.trim() || null, patch.terms?.trim() || null, JSON.stringify(newTimeline)],
        );
      });
    },

    async createClaim(warrantyId, issue, assignedTo, actorUserId) {
      if (!issue.trim()) throw badRequest("يرجى وصف المشكلة المبلغ عنها", "claim_issue_required");
      return db.txWithActor(actorUserId, async (client) => {
        const w = await client.query<{ id: string; warranty_number: string; timeline: unknown }>(
          `SELECT id, warranty_number, timeline FROM warranties WHERE id = $1 AND deleted_at IS NULL`,
          [warrantyId],
        );
        const warranty = w.rows[0];
        if (!warranty) throw notFound("الضمان غير موجود", "warranty_not_found");
        const claimNumber = `TB-CLM-${await nextSequenceNumber(client, "warranty_claims")}`;
        const actor = await client.query<{ name: string | null; email: string | null }>(`SELECT name, email FROM users WHERE id = $1`, [actorUserId]);
        const byName = actor.rows[0]?.name ?? actor.rows[0]?.email ?? "موظف";
        const assignedName = assignedTo ? await staffName(client, assignedTo) : null;
        await client.query(
          `INSERT INTO warranty_claims (claim_number, warranty_id, warranty_number, status, issue, assigned_to, assigned_name, timeline)
           VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7::jsonb)`,
          [claimNumber, warrantyId, warranty.warranty_number, issue.trim(), assignedTo, assignedName, JSON.stringify([{ status: "pending", at: Date.now(), byName, note: "تم فتح المطالبة" }])],
        );
        const timeline = Array.isArray(warranty.timeline) ? warranty.timeline : [];
        await client.query(
          `UPDATE warranties SET timeline = $2::jsonb WHERE id = $1`,
          [warrantyId, JSON.stringify([...timeline, { status: "claim_submitted", at: Date.now(), byName, note: `مطالبة ${claimNumber}` }])],
        );
        return { claimNumber };
      });
    },

    async updateClaimStatus(id, patch, actorUserId, actorRole) {
      return db.txWithActor(actorUserId, async (client) => {
        const res = await client.query<{ id: string; warranty_id: string; assigned_to: string | null; timeline: unknown }>(
          `SELECT id, warranty_id, assigned_to, timeline FROM warranty_claims WHERE id = $1 AND deleted_at IS NULL`,
          [id],
        );
        const claim = res.rows[0];
        if (!claim) throw notFound("المطالبة غير موجودة", "claim_not_found");

        // Employees may only act on claims ASSIGNED to them.
        if (actorRole !== "super_admin" && actorRole !== "admin" && claim.assigned_to !== actorUserId) {
          throw forbidden("غير مصرح — يمكنك معالجة المطالبات المسندة إليك فقط", "claim_not_assigned");
        }

        const actor = await client.query<{ name: string | null; email: string | null }>(`SELECT name, email FROM users WHERE id = $1`, [actorUserId]);
        const byName = actor.rows[0]?.name ?? actor.rows[0]?.email ?? "موظف";
        const timeline = Array.isArray(claim.timeline) ? claim.timeline : [];
        await client.query(
          `UPDATE warranty_claims SET status = $2, diagnosis = COALESCE($3, diagnosis), resolution = COALESCE($4, resolution),
                  repair_type = COALESCE($5, repair_type), timeline = $6::jsonb
           WHERE id = $1`,
          [id, patch.status, patch.diagnosis?.trim() || null, patch.resolution?.trim() || null, patch.repairType ?? null, JSON.stringify([...timeline, { status: patch.status, at: Date.now(), byName, note: patch.note?.trim() || null }])],
        );

        // Mirror the outcome onto the warranty (replaced → old certificate void).
        const w = await client.query<{ timeline: unknown }>(`SELECT timeline FROM warranties WHERE id = $1`, [claim.warranty_id]);
        const wTimeline = Array.isArray(w.rows[0]?.timeline) ? w.rows[0]!.timeline : [];
        let label = `claim_${patch.status}`;
        let wStatus: string | null = null;
        if (patch.status === "replaced") {
          label = "device_replaced";
          wStatus = "void";
        }
        await client.query(
          `UPDATE warranties SET timeline = $2::jsonb ${wStatus ? `, status = 'void'` : ""} WHERE id = $1`,
          [claim.warranty_id, JSON.stringify([...wTimeline, { status: label, at: Date.now(), byName, note: patch.note?.trim() || null }])],
        );
      });
    },

    async assignClaim(id, assignedTo, actorUserId) {
      return db.txWithActor(actorUserId, async (client) => {
        const res = await client.query<{ id: string; status: string; timeline: unknown }>(
          `SELECT id, status, timeline FROM warranty_claims WHERE id = $1 AND deleted_at IS NULL`,
          [id],
        );
        const claim = res.rows[0];
        if (!claim) throw notFound("المطالبة غير موجودة", "claim_not_found");
        const actor = await client.query<{ name: string | null; email: string | null }>(`SELECT name, email FROM users WHERE id = $1`, [actorUserId]);
        const byName = actor.rows[0]?.name ?? actor.rows[0]?.email ?? "موظف";
        const assignedName = assignedTo ? await staffName(client, assignedTo) : null;
        const timeline = Array.isArray(claim.timeline) ? claim.timeline : [];
        await client.query(
          `UPDATE warranty_claims SET assigned_to = $2, assigned_name = $3, timeline = $4::jsonb WHERE id = $1`,
          [id, assignedTo, assignedName, JSON.stringify([...timeline, { status: claim.status, at: Date.now(), byName, note: assignedTo ? `إسناد المطالبة إلى ${assignedName ?? "موظف"}` : "إلغاء الإسناد" }])],
        );
      });
    },
  };
}

/** Resolve a staff member's display name. */
async function staffName(client: PoolClient, userId: string): Promise<string | null> {
  const rows = await client.query<{ name: string | null; email: string | null }>(`SELECT name, email FROM users WHERE id = $1`, [userId]);
  const u = rows.rows[0];
  return u?.name ?? u?.email ?? null;
}

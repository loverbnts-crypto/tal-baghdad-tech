/**
 * installments/installments.service.ts — تقسيط requests.
 *
 * Public: create (guests allowed; rate-limited per phone). Staff:
 * list/get/update/assign. Employee file access is scoped at the file layer
 * (assigned_to match).
 */
import type { Db } from "../common/db.js";
import { apiRows } from "../common/db.js";
import { badRequest, notFound, tooManyRequests } from "../common/errors.js";
import { normalizeOrderPhone } from "../common/phones.js";
import { nextSequenceNumber } from "../common/numbers.js";

export type InstallmentStatus = "pending" | "approved" | "rejected" | "completed" | "needs_docs";

export interface InstallmentApi {
  id: string;
  requestNumber: string;
  status: InstallmentStatus;
  statusHistory: unknown;
  customerName: string;
  customerPhone: string;
  province: string;
  city: string;
  customerAddress: string;
  nationalId: string;
  job: string;
  monthlySalary: number;
  employer: string;
  productId: string | null;
  productName: string;
  productPrice: number;
  downPayment: number;
  months: number;
  monthlyPayment: number;
  notes: string | null;
  assignedTo: string | null;
  internalNotes: string | null;
  createdAt: number;
}

export interface CreateInstallmentInput {
  customerName: string;
  customerPhone: string;
  province: string;
  city: string;
  customerAddress: string;
  nationalId: string;
  job: string;
  monthlySalary: number;
  employer: string;
  productId?: string;
  productName: string;
  productPrice: number;
  downPayment: number;
  months: number;
  monthlyPayment: number;
  notes?: string;
}

const INSTALLMENT_RATE_MAX_PER_WINDOW = 5;
const INSTALLMENT_RATE_WINDOW_MS = 60 * 60_000;

const ROW_SELECT = `id, request_number, status, status_history, customer_name, customer_phone, province, city,
  customer_address, national_id, job, monthly_salary, employer, product_id, product_name, product_price,
  down_payment, months, monthly_payment, notes, assigned_to, internal_notes, created_at`;

export interface InstallmentsService {
  create(input: CreateInstallmentInput, ctx: { ip: string | null }): Promise<InstallmentApi>;
  list(opts: { search?: string; status?: InstallmentStatus; offset: number; limit: number }): Promise<{ rows: InstallmentApi[]; total: number }>;
  stats(): Promise<Record<string, number>>;
  getById(id: string): Promise<InstallmentApi>;
  update(id: string, patch: { status?: InstallmentStatus; notes?: string; internalNotes?: string }, actorUserId: string | null): Promise<InstallmentApi>;
  assign(id: string, assignedTo: string | null, actorUserId: string | null): Promise<void>;
}

export function createInstallmentsService(db: Db): InstallmentsService {
  const row = (r: Record<string, unknown>): InstallmentApi => apiRows<InstallmentApi>([r])[0]!;

  return {
    async create(input, { ip }) {
      const phone = normalizeOrderPhone(input.customerPhone);
      if (!input.customerName.trim()) throw badRequest("يرجى إدخال الاسم", "name_required");
      if (!/^0\d{9,10}$/.test(phone)) throw badRequest("يرجى إدخال رقم هاتف صحيح", "phone_invalid");
      if (!input.nationalId.trim()) throw badRequest("يرجى إدخال رقم الهوية الوطنية", "national_id_required");
      if (![6, 12, 18, 24].includes(input.months)) throw badRequest("مدة التقسيط يجب أن تكون 6 أو 12 أو 18 أو 24 شهراً", "months_invalid");
      if (input.downPayment < 0 || input.monthlyPayment < 0 || input.productPrice < 0) throw badRequest("قيم مالية غير صالحة", "money_invalid");

      return db.tx(async (client) => {
        const rate = await client.query<{ c: number }>(
          `SELECT count(*)::int AS c FROM installment_requests
           WHERE customer_phone = $1 AND created_at > now() - ($2 || ' milliseconds')::interval`,
          [phone, String(INSTALLMENT_RATE_WINDOW_MS)],
        );
        if ((rate.rows[0]?.c ?? 0) >= INSTALLMENT_RATE_MAX_PER_WINDOW) {
          throw tooManyRequests("وصلت إلى الحد الأقصى لطلبات التقسيط خلال ساعة — حاول لاحقاً", "installment_rate_limited");
        }
        const requestNumber = `TB-INS-${await nextSequenceNumber(client, "installments")}`;
        const rows = await client.query<Record<string, unknown>>(
          `INSERT INTO installment_requests
             (request_number, status, status_history, customer_name, customer_phone, province, city,
              customer_address, national_id, job, monthly_salary, employer, product_id, product_name,
              product_price, down_payment, months, monthly_payment, notes)
           VALUES ($1, 'pending', $2::jsonb, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
           RETURNING ${ROW_SELECT}`,
          [
            requestNumber,
            JSON.stringify([{ status: "pending", at: Date.now() }]),
            input.customerName.trim(),
            phone,
            input.province.trim(),
            input.city.trim(),
            input.customerAddress.trim(),
            input.nationalId.trim(),
            input.job.trim(),
            Math.floor(input.monthlySalary),
            input.employer.trim(),
            input.productId ?? null,
            input.productName.trim(),
            Math.floor(input.productPrice),
            Math.floor(input.downPayment),
            input.months,
            Math.floor(input.monthlyPayment),
            input.notes?.trim() || null,
          ],
        );
        return row(rows.rows[0]!);
      });
    },

    async list({ search, status, offset, limit }) {
      const where: string[] = ["deleted_at IS NULL"];
      const params: unknown[] = [];
      if (status) {
        params.push(status);
        where.push(`status = $${params.length}`);
      }
      if (search) {
        const q = search.trim();
        params.push(`%${q}%`);
        where.push(`(request_number ILIKE $${params.length} OR customer_name ILIKE $${params.length} OR customer_phone ILIKE $${params.length} OR national_id ILIKE $${params.length})`);
      }
      params.push(limit, offset);
      const whereSql = where.join(" AND ");
      const rows = await db.query<Record<string, unknown>>(
        `SELECT ${ROW_SELECT} FROM installment_requests WHERE ${whereSql} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      const total = await db.query<{ c: number }>(`SELECT count(*)::int AS c FROM installment_requests WHERE ${whereSql}`, params.slice(0, -2));
      return { rows: rows.map(row), total: total[0]?.c ?? 0 };
    },

    async stats() {
      const rows = await db.query<{ status: string; c: number }>(`SELECT status, count(*)::int AS c FROM installment_requests WHERE deleted_at IS NULL GROUP BY status`);
      const out: Record<string, number> = { pending: 0, approved: 0, rejected: 0, completed: 0, needs_docs: 0 };
      let total = 0;
      for (const r of rows) {
        out[r.status] = r.c;
        total += r.c;
      }
      return { total, ...out };
    },

    async getById(id) {
      const rows = await db.query<Record<string, unknown>>(`SELECT ${ROW_SELECT} FROM installment_requests WHERE id = $1 AND deleted_at IS NULL`, [id]);
      if (!rows[0]) throw notFound("طلب التقسيط غير موجود", "installment_not_found");
      return row(rows[0]);
    },

    async update(id, patch, actorUserId) {
      return db.txWithActor(actorUserId, async (client) => {
        const existing = await client.query<{ id: string }>(`SELECT id FROM installment_requests WHERE id = $1 AND deleted_at IS NULL`, [id]);
        if (!existing.rows[0]) throw notFound("طلب التقسيط غير موجود", "installment_not_found");
        const sets: string[] = [];
        const params: unknown[] = [];
        if (patch.status) {
          params.push(patch.status);
          sets.push(`status = $${params.length}`);
        }
        if (patch.notes !== undefined) {
          params.push(patch.notes?.trim() || null);
          sets.push(`notes = $${params.length}`);
        }
        if (patch.internalNotes !== undefined) {
          params.push(patch.internalNotes?.trim() || null);
          sets.push(`internal_notes = $${params.length}`);
        }
        if (sets.length === 0) throw badRequest("لا توجد حقول للتحديث", "nothing_to_update");
        params.push(id);
        const updated = await client.query<Record<string, unknown>>(
          `UPDATE installment_requests SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING ${ROW_SELECT}`,
          params,
        );
        return row(updated.rows[0]!);
      });
    },

    async assign(id, assignedTo, actorUserId) {
      return db.txWithActor(actorUserId, async (client) => {
        const existing = await client.query<{ id: string }>(`SELECT id FROM installment_requests WHERE id = $1 AND deleted_at IS NULL`, [id]);
        if (!existing.rows[0]) throw notFound("طلب التقسيط غير موجود", "installment_not_found");
        await client.query(`UPDATE installment_requests SET assigned_to = $2 WHERE id = $1`, [id, assignedTo]);
      });
    },
  };
}

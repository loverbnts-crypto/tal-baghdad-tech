import { apiRows } from "../common/db.js";
import { badRequest, notFound, tooManyRequests } from "../common/errors.js";
import { normalizeOrderPhone } from "../common/phones.js";
import { nextSequenceNumber } from "../common/numbers.js";
const REPAIR_RATE_MAX_PER_WINDOW = 5;
const REPAIR_RATE_WINDOW_MS = 60 * 60_000;
const ROW_SELECT = `id, request_number, status, status_history, customer_name, customer_phone, alt_phone,
  governorate, city, customer_address, preferred_contact, preferred_pickup, preferred_date,
  device_type, device_brand, device_model, device_color, device_serial, device_imei,
  device_warranty_status, device_purchase_date, problem_category, problem_description,
  problem_accessories, notes, technician_id, technician_name, assigned_at, completed_at,
  estimated_cost, final_cost, cost_breakdown, parts_used, technician_notes, internal_notes, created_at`;
export function createRepairsService(db) {
    const row = (r) => apiRows([r])[0];
    return {
        async create(input, { ip }) {
            const phone = normalizeOrderPhone(input.customerPhone);
            if (!input.customerName.trim())
                throw badRequest("يرجى إدخال الاسم", "name_required");
            if (!/^0\d{9,10}$/.test(phone))
                throw badRequest("يرجى إدخال رقم هاتف صحيح", "phone_invalid");
            if (!input.deviceType || !input.deviceBrand || !input.deviceModel)
                throw badRequest("يرجى إدخال بيانات الجهاز", "device_required");
            if (!input.problemCategory || !input.problemDescription.trim())
                throw badRequest("يرجى وصف المشكلة", "problem_required");
            return db.tx(async (client) => {
                const rate = await client.query(`SELECT count(*)::int AS c FROM repair_requests
           WHERE customer_phone = $1 AND created_at > now() - ($2 || ' milliseconds')::interval`, [phone, String(REPAIR_RATE_WINDOW_MS)]);
                if ((rate.rows[0]?.c ?? 0) >= REPAIR_RATE_MAX_PER_WINDOW) {
                    throw tooManyRequests("وصلت إلى الحد الأقصى لطلبات الصيانة خلال ساعة — حاول لاحقاً", "repair_rate_limited");
                }
                const requestNumber = `TB-RPR-${await nextSequenceNumber(client, "repairs")}`;
                const rows = await client.query(`INSERT INTO repair_requests
             (request_number, status, status_history, customer_name, customer_phone, alt_phone, governorate, city,
              customer_address, preferred_contact, preferred_pickup, preferred_date, device_type, device_brand,
              device_model, device_color, device_serial, device_imei, device_warranty_status, device_purchase_date,
              problem_category, problem_description, problem_accessories, notes)
           VALUES ($1, 'received', $2::jsonb, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22::jsonb, $23)
           RETURNING ${ROW_SELECT}`, [
                    requestNumber,
                    JSON.stringify([{ status: "received", at: Date.now() }]),
                    input.customerName.trim(),
                    phone,
                    input.altPhone?.trim() || null,
                    input.governorate.trim(),
                    input.city.trim(),
                    input.customerAddress.trim(),
                    input.preferredContact?.trim() || null,
                    input.preferredPickup?.trim() || null,
                    input.preferredDate?.trim() || null,
                    input.deviceType,
                    input.deviceBrand.trim(),
                    input.deviceModel.trim(),
                    input.deviceColor?.trim() || null,
                    input.deviceSerial?.trim() || null,
                    input.deviceImei?.trim() || null,
                    input.deviceWarrantyStatus?.trim() || null,
                    input.devicePurchaseDate?.trim() || null,
                    input.problemCategory,
                    input.problemDescription.trim(),
                    JSON.stringify(Array.isArray(input.problemAccessories) ? input.problemAccessories : []),
                    input.notes?.trim() || null,
                ]);
                return row(rows.rows[0]);
            });
        },
        async list({ search, status, offset, limit }) {
            const where = ["deleted_at IS NULL"];
            const params = [];
            if (status) {
                params.push(status);
                where.push(`status = $${params.length}`);
            }
            if (search) {
                const q = search.trim();
                params.push(`%${q}%`);
                where.push(`(request_number ILIKE $${params.length} OR customer_name ILIKE $${params.length} OR customer_phone ILIKE $${params.length} OR device_model ILIKE $${params.length})`);
            }
            params.push(limit, offset);
            const whereSql = where.join(" AND ");
            const rows = await db.query(`SELECT ${ROW_SELECT} FROM repair_requests WHERE ${whereSql} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
            const total = await db.query(`SELECT count(*)::int AS c FROM repair_requests WHERE ${whereSql}`, params.slice(0, -2));
            return { rows: rows.map(row), total: total[0]?.c ?? 0 };
        },
        async stats() {
            const rows = await db.query(`SELECT status, count(*)::int AS c FROM repair_requests WHERE deleted_at IS NULL GROUP BY status`);
            const out = { received: 0, waiting_inspection: 0, inspection_complete: 0, waiting_approval: 0, waiting_parts: 0, under_repair: 0, quality_check: 0, ready_pickup: 0, delivered: 0, cancelled: 0 };
            let total = 0;
            for (const r of rows) {
                out[r.status] = r.c;
                total += r.c;
            }
            return { total, ...out };
        },
        async getById(id) {
            const rows = await db.query(`SELECT ${ROW_SELECT} FROM repair_requests WHERE id = $1 AND deleted_at IS NULL`, [id]);
            if (!rows[0])
                throw notFound("طلب الصيانة غير موجود", "repair_not_found");
            return row(rows[0]);
        },
        async update(id, patch, actorUserId) {
            return db.txWithActor(actorUserId, async (client) => {
                const existing = await client.query(`SELECT id FROM repair_requests WHERE id = $1 AND deleted_at IS NULL`, [id]);
                if (!existing.rows[0])
                    throw notFound("طلب الصيانة غير موجود", "repair_not_found");
                const sets = [];
                const params = [];
                const push = (col, value, cast = "") => {
                    params.push(value);
                    sets.push(`${col} = $${params.length}${cast}`);
                };
                if (patch.status)
                    push("status", patch.status);
                if (patch.estimatedCost !== undefined)
                    push("estimated_cost", patch.estimatedCost);
                if (patch.finalCost !== undefined)
                    push("final_cost", patch.finalCost);
                if (patch.technicianNotes !== undefined)
                    push("technician_notes", patch.technicianNotes?.trim() || null);
                if (patch.internalNotes !== undefined)
                    push("internal_notes", patch.internalNotes?.trim() || null);
                if (patch.costBreakdown !== undefined)
                    push("cost_breakdown", JSON.stringify(patch.costBreakdown ?? []), "::jsonb");
                if (patch.partsUsed !== undefined)
                    push("parts_used", JSON.stringify(patch.partsUsed ?? []), "::jsonb");
                if (patch.status === "delivered")
                    push("completed_at", new Date());
                if (sets.length === 0)
                    throw badRequest("لا توجد حقول للتحديث", "nothing_to_update");
                params.push(id);
                const updated = await client.query(`UPDATE repair_requests SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING ${ROW_SELECT}`, params);
                return row(updated.rows[0]);
            });
        },
        async assign(id, technicianId, actorUserId) {
            return db.txWithActor(actorUserId, async (client) => {
                const existing = await client.query(`SELECT id FROM repair_requests WHERE id = $1 AND deleted_at IS NULL`, [id]);
                if (!existing.rows[0])
                    throw notFound("طلب الصيانة غير موجود", "repair_not_found");
                let technicianName = null;
                if (technicianId) {
                    const t = await client.query(`SELECT name, email FROM users WHERE id = $1`, [technicianId]);
                    technicianName = t.rows[0]?.name ?? t.rows[0]?.email ?? null;
                }
                await client.query(`UPDATE repair_requests SET technician_id = $2, technician_name = $3, assigned_at = CASE WHEN $2 IS NULL THEN assigned_at ELSE now() END WHERE id = $1`, [id, technicianId, technicianName]);
            });
        },
    };
}

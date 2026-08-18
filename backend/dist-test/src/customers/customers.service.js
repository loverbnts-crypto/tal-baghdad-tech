import { apiRows } from "../common/db.js";
import { notFound } from "../common/errors.js";
const ROW_SELECT = `id, customer_number, phone, name, alt_phone, governorate, city, address, landmark,
  order_count, completed_orders, total_spent, tier, notes, first_order_at, last_order_at, created_at`;
export function createCustomersService(db) {
    const row = (r) => apiRows([r])[0];
    return {
        async list({ search, tier, sort, offset, limit }) {
            const where = ["deleted_at IS NULL"];
            const params = [];
            if (tier && ["new", "returning", "vip"].includes(tier)) {
                params.push(tier);
                where.push(`tier = $${params.length}`);
            }
            if (search) {
                const q = search.trim();
                params.push(`%${q}%`);
                where.push(`(phone ILIKE $${params.length} OR name ILIKE $${params.length} OR governorate ILIKE $${params.length})`);
            }
            params.push(limit, offset);
            const whereSql = where.join(" AND ");
            const orderBy = sort === "oldest" ? "first_order_at ASC" : sort === "orders" ? "order_count DESC" : sort === "spending" ? "total_spent DESC" : "created_at DESC";
            const rows = await db.query(`SELECT ${ROW_SELECT} FROM customers WHERE ${whereSql} ORDER BY ${orderBy} LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
            const total = await db.query(`SELECT count(*)::int AS c FROM customers WHERE ${whereSql}`, params.slice(0, -2));
            return { rows: rows.map(row), total: total[0]?.c ?? 0 };
        },
        async stats() {
            const rows = await db.query(`SELECT tier, count(*)::int AS c FROM customers WHERE deleted_at IS NULL GROUP BY tier`);
            const byTier = { new: 0, returning: 0, vip: 0 };
            let total = 0;
            for (const r of rows) {
                byTier[r.tier] = r.c;
                total += r.c;
            }
            const spent = await db.query(`SELECT COALESCE(sum(total_spent), 0)::int AS s FROM customers WHERE deleted_at IS NULL`);
            return { total, byTier, totalSpent: spent[0]?.s ?? 0 };
        },
        async getById(id) {
            const rows = await db.query(`SELECT ${ROW_SELECT} FROM customers WHERE id = $1 AND deleted_at IS NULL`, [id]);
            if (!rows[0])
                throw notFound("العميل غير موجود", "customer_not_found");
            return row(rows[0]);
        },
        async updateNotes(id, notes, actorUserId) {
            return db.txWithActor(actorUserId, async (client) => {
                const res = await client.query(`UPDATE customers SET notes = $2 WHERE id = $1 AND deleted_at IS NULL RETURNING id`, [id, notes?.trim() || null]);
                if (!res.rows[0])
                    throw notFound("العميل غير موجود", "customer_not_found");
            });
        },
    };
}

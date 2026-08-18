export function registerAnalyticsRoutes(app, deps) {
    const { db, authMiddleware } = deps;
    app.get("/overview", { preHandler: authMiddleware.requirePermission("analytics.read") }, async () => {
        const [orders, customers, products, inquiries, installments, repairs, warranties] = await Promise.all([
            db.query(`SELECT count(*)::int AS c, COALESCE(sum(total), 0)::int AS revenue FROM orders WHERE deleted_at IS NULL`),
            db.query(`SELECT count(*)::int AS c FROM customers WHERE deleted_at IS NULL`),
            db.query(`SELECT count(*)::int AS c FROM products WHERE deleted_at IS NULL`),
            db.query(`SELECT count(*)::int AS c FROM inquiries WHERE deleted_at IS NULL AND status = 'new'`),
            db.query(`SELECT count(*)::int AS c FROM installment_requests WHERE deleted_at IS NULL AND status = 'pending'`),
            db.query(`SELECT count(*)::int AS c FROM repair_requests WHERE deleted_at IS NULL AND status <> 'delivered' AND status <> 'cancelled'`),
            db.query(`SELECT count(*)::int AS c FROM warranties WHERE deleted_at IS NULL AND status <> 'void'`),
        ]);
        const recentOrders = await db.query(`SELECT id, order_number, status, customer_name, total, created_at FROM orders
       WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 10`);
        const byStatus = await db.query(`SELECT status, count(*)::int AS c FROM orders WHERE deleted_at IS NULL GROUP BY status`);
        const statusCounts = {};
        for (const r of byStatus)
            statusCounts[r.status] = r.c;
        return {
            orders: { total: orders[0]?.c ?? 0, revenue: orders[0]?.revenue ?? 0, byStatus: statusCounts },
            customers: customers[0]?.c ?? 0,
            products: products[0]?.c ?? 0,
            newInquiries: inquiries[0]?.c ?? 0,
            pendingInstallments: installments[0]?.c ?? 0,
            activeRepairs: repairs[0]?.c ?? 0,
            warranties: warranties[0]?.c ?? 0,
            recentOrders,
        };
    });
}

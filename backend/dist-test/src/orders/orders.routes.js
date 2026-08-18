import { z } from "zod";
import { validate } from "../common/validate.js";
import { parsePagination } from "../common/pagination.js";
const OrderStatusSchema = z.enum(["new", "confirmed", "preparing", "shipped", "delivered", "cancelled"]);
const PaymentMethodSchema = z.enum(["cod", "bank_transfer", "zain_cash"]);
const DeliveryMethodSchema = z.enum(["karbala", "other"]);
const CreateOrderBody = z.object({
    customer: z.object({
        name: z.string().min(1).max(120),
        phone: z.string().min(6).max(20),
        altPhone: z.string().max(20).optional(),
        governorate: z.string().min(1).max(80),
        city: z.string().min(1).max(80),
        address: z.string().min(1).max(300),
        landmark: z.string().max(300).optional(),
        notes: z.string().max(1000).optional(),
    }),
    items: z.array(z.object({ productId: z.string().min(1).max(64), quantity: z.number().int().min(1).max(999) })).min(1),
    paymentMethod: PaymentMethodSchema,
    deliveryMethod: DeliveryMethodSchema,
    couponCode: z.string().max(30).optional(),
});
const ByNumberQuery = z.object({
    orderNumber: z.string().min(1).max(30),
    phone: z.string().min(1).max(20),
});
const StatusBody = z.object({ status: OrderStatusSchema });
const ShippingSettingsBody = z.object({
    karbalaFee: z.number().int().min(0).max(1_000_000_000),
    otherFee: z.number().int().min(0).max(1_000_000_000),
});
export function registerOrdersRoutes(app, deps) {
    const { orders, authMiddleware, audit } = deps;
    app.get("/shipping-settings", async () => orders.getShippingSettings());
    // Public: number alone is NEVER enough — the caller must prove the exact
    // phone used at checkout. Wrong/missing phone → 404-equivalent (null).
    app.get("/by-number", async (request) => {
        const query = validate(ByNumberQuery, request.query);
        const order = await orders.getOrderByNumber(query.orderNumber, query.phone);
        await audit.write({
            actorUserId: request.auth?.user?.id ?? null,
            action: "order.lookup",
            resource: "orders",
            details: { orderNumber: query.orderNumber.toUpperCase(), found: Boolean(order) },
            ip: request.clientIp,
            userAgent: request.clientUserAgent,
            result: order ? "success" : "denied",
        });
        return order;
    });
    app.get("/my", { preHandler: authMiddleware.requireAuth() }, async (request) => orders.myOrders(request.auth.user.id));
    app.post("/", async (request) => {
        const body = validate(CreateOrderBody, request.body);
        const order = await orders.createOrder(body, {
            userId: request.auth?.user?.id ?? null,
            ip: request.clientIp,
        });
        return order;
    });
    // ---- staff ------------------------------------------------------------
    app.get("/", { preHandler: authMiddleware.requirePermission("orders.read") }, async (request) => {
        const { offset, limit } = parsePagination(request.query);
        const q = request.query;
        const status = q.status && OrderStatusSchema.safeParse(q.status).success ? q.status : undefined;
        const result = await orders.list({ search: q.search, status, offset, limit });
        return result;
    });
    app.get("/stats", { preHandler: authMiddleware.requirePermission("orders.read") }, async () => orders.stats());
    app.get("/:id", { preHandler: authMiddleware.requirePermission("orders.read") }, async (request) => {
        const { id } = request.params;
        return orders.getById(id);
    });
    app.patch("/:id/status", { preHandler: authMiddleware.requirePermission("orders.update") }, async (request) => {
        const { id } = request.params;
        const body = validate(StatusBody, request.body);
        const result = await orders.updateStatus(id, body.status, request.auth.user.id);
        await audit.write({
            actorUserId: request.auth.user.id,
            action: "order.update_status",
            resource: "orders",
            resourceId: id,
            details: { orderNumber: result.orderNumber, status: body.status },
            ip: request.clientIp,
            userAgent: request.clientUserAgent,
        });
        return result;
    });
    app.patch("/shipping-settings", { preHandler: authMiddleware.requirePermission("orders.settings") }, async (request) => {
        const body = validate(ShippingSettingsBody, request.body);
        await orders.updateShippingSettings(body.karbalaFee, body.otherFee);
        return { ok: true };
    });
}

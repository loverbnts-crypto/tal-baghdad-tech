/**
 * app.ts — composes the Fastify application.
 *
 * Dependency order (each layer only depends on what it needs):
 *   env → logger → db (pg Pool) → security primitives → services
 *       → auth middleware → routes
 *
 * buildApp({ env, pool, storage?, logger? }) is used by BOTH server.ts
 * (production) and the test suite (fastify inject + pg-mem).
 */
import Fastify, {} from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { createLogger } from "./common/logger.js";
import { createDb } from "./common/db.js";
import { createAuditService } from "./audit/audit.service.js";
import { createSessionsService } from "./auth/sessions.service.js";
import { createMfaService } from "./auth/mfa.service.js";
import { createMailer } from "./auth/mailer.js";
import { createAuthService } from "./auth/auth.service.js";
import { createAuthMiddleware } from "./middleware/auth.js";
import { createStorageProvider } from "./storage/storage.js";
import { createFilesService } from "./storage/files.service.js";
import { createProductsService } from "./products/products.service.js";
import { createOrdersService } from "./orders/orders.service.js";
import { createWarrantiesService } from "./warranties/warranties.service.js";
import { createRepairsService } from "./repairs/repairs.service.js";
import { createInstallmentsService } from "./installments/installments.service.js";
import { createCustomersService } from "./customers/customers.service.js";
import { createCouponsService } from "./coupons/coupons.service.js";
import { registerApiRoutes } from "./routes/index.js";
import requestContext from "./plugins/request-context.js";
import securityHeaders from "./plugins/security-headers.js";
import errorHandler from "./plugins/error-handler.js";
import { ensureDatabase } from "./db/ensure.js";
export async function buildApp(opts) {
    const logger = opts.logger ?? createLogger({ json: opts.env.NODE_ENV === "production" });
    const db = createDb(opts.pool);
    if (!opts.skipEnsure) {
        await ensureDatabase(db);
    }
    const storage = opts.storage ?? createStorageProvider(opts.env);
    const audit = createAuditService(db);
    const sessions = createSessionsService(db, opts.env);
    const mfa = createMfaService(db, opts.env.APP_ENC_KEY);
    const mailer = createMailer({
        resendApiKey: opts.env.RESEND_API_KEY,
        fromEmail: opts.env.RESEND_FROM_EMAIL,
        nodeEnv: opts.env.NODE_ENV,
        logger,
    });
    const auth = createAuthService({ db, sessions, mfa, mailer, env: opts.env });
    const authMiddleware = createAuthMiddleware(db, sessions);
    const files = createFilesService(db, storage);
    const products = createProductsService(db);
    const orders = createOrdersService(db);
    const warranties = createWarrantiesService(db);
    const repairs = createRepairsService(db);
    const installments = createInstallmentsService(db);
    const customers = createCustomersService(db);
    const coupons = createCouponsService(db);
    const deps = {
        env: opts.env,
        db,
        logger,
        storage,
        audit,
        sessions,
        mfa,
        auth,
        authMiddleware,
        files,
        products,
        orders,
        warranties,
        repairs,
        installments,
        customers,
        coupons,
    };
    const app = Fastify({
        logger: false, // we use our own structured logger
        disableRequestLogging: true,
        trustProxy: true,
        bodyLimit: 2 * 1024 * 1024, // 2 MiB JSON bodies
    });
    await app.register(cookie);
    await app.register(requestContext);
    await app.register(securityHeaders, { cspDefaultSrc: opts.env.CSP_DEFAULT_SRC });
    await app.register(errorHandler, { logger });
    await app.register(rateLimit, {
        global: true,
        max: 300,
        timeWindow: "1 minute",
        // 429 body shape matches the API error envelope.
        errorResponseBuilder: (_req, context) => ({
            error: { code: "rate_limited", message: "طلبات كثيرة جداً — حاول بعد قليل", requestId: "unknown" },
        }),
    });
    registerApiRoutes(app, deps);
    // Root probe (unversioned).
    app.get("/", async () => ({ service: "tel-baghdad-api", status: "ok" }));
    return { app, deps };
}

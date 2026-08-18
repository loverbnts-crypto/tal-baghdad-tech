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
import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import type { Pool } from "pg";

import { createLogger, type Logger } from "./common/logger.js";
import { createDb, type Db } from "./common/db.js";
import { createAuditService, type AuditService } from "./audit/audit.service.js";
import { createSessionsService, type SessionsService } from "./auth/sessions.service.js";
import { createMfaService, type MfaService } from "./auth/mfa.service.js";
import { createMailer } from "./auth/mailer.js";
import { createAuthService, type AuthService } from "./auth/auth.service.js";
import { createAuthMiddleware, type AuthMiddleware } from "./middleware/auth.js";
import { createStorageProvider, type StorageProvider } from "./storage/storage.js";
import { createFilesService, type FilesService } from "./storage/files.service.js";
import { createProductsService, type ProductsService } from "./products/products.service.js";
import { createOrdersService, type OrdersService } from "./orders/orders.service.js";
import { createWarrantiesService, type WarrantiesService } from "./warranties/warranties.service.js";
import { createRepairsService, type RepairsService } from "./repairs/repairs.service.js";
import { createInstallmentsService, type InstallmentsService } from "./installments/installments.service.js";
import { createCustomersService, type CustomersService } from "./customers/customers.service.js";
import { createCouponsService, type CouponsService } from "./coupons/coupons.service.js";
import { registerApiRoutes } from "./routes/index.js";
import requestContext from "./plugins/request-context.js";
import securityHeaders from "./plugins/security-headers.js";
import errorHandler from "./plugins/error-handler.js";
import { ensureDatabase } from "./db/ensure.js";
import type { Env } from "./config/env.js";

export interface AppDeps {
  env: Env;
  db: Db;
  logger: Logger;
  storage: StorageProvider;
  audit: AuditService;
  sessions: SessionsService;
  mfa: MfaService;
  auth: AuthService;
  authMiddleware: AuthMiddleware;
  files: FilesService;
  products: ProductsService;
  orders: OrdersService;
  warranties: WarrantiesService;
  repairs: RepairsService;
  installments: InstallmentsService;
  customers: CustomersService;
  coupons: CouponsService;
}

export interface BuildAppOptions {
  env: Env;
  pool: Pool;
  logger?: Logger;
  storage?: StorageProvider;
  /** Skip the boot-time ensureDatabase call (tests may pre-seed). */
  skipEnsure?: boolean;
}

export async function buildApp(opts: BuildAppOptions): Promise<{ app: FastifyInstance; deps: AppDeps }> {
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

  const deps: AppDeps = {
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

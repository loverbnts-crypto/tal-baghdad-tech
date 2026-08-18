/**
 * routes/index.ts — assembles all module routers under /api/v1/<module>.
 *
 * Every module declares RELATIVE paths (e.g. orders: "/by-number",
 * users: "/me", employees: "/"), so each one must be mounted under its own
 * prefix — otherwise the paths collide (e.g. auth's "/me" vs users' "/me")
 * and Fastify throws "already declared" at boot. The prefix is applied HERE
 * so the module files stay clean and the public URL contract stays:
 *
 *   /api/v1/auth|users|files|uploads|products|orders|warranties|repairs|
 *   installments|customers|coupons|inquiries|cms|analytics|employees/*
 */
import type { FastifyInstance } from "fastify";
import type { AppDeps } from "../app.js";
import { registerAuthRoutes } from "../auth/auth.routes.js";
import { registerUsersRoutes } from "../users/users.routes.js";
import { registerFilesRoutes } from "../files/files.routes.js";
import { registerUploadsRoutes } from "../uploads/uploads.routes.js";
import { registerProductsRoutes } from "../products/products.routes.js";
import { registerOrdersRoutes } from "../orders/orders.routes.js";
import { registerWarrantiesRoutes } from "../warranties/warranties.routes.js";
import { registerRepairsRoutes } from "../repairs/repairs.routes.js";
import { registerInstallmentsRoutes } from "../installments/installments.routes.js";
import { registerCustomersRoutes } from "../customers/customers.routes.js";
import { registerCouponsRoutes } from "../coupons/coupons.routes.js";
import { registerInquiriesRoutes } from "../inquiries/inquiries.routes.js";
import { registerCmsRoutes } from "../cms/cms.routes.js";
import { registerAnalyticsRoutes } from "../analytics/analytics.routes.js";
import { registerEmployeesRoutes } from "../employees/employees.routes.js";

/** Mount one module router under `${prefix}` (inside the /api/v1 scope). */
function mount(app: FastifyInstance, prefix: string, register: (m: FastifyInstance) => void): void {
  app.register(async (m) => register(m), { prefix });
}

export function registerApiRoutes(app: FastifyInstance, deps: AppDeps): void {
  app.register(
    async (api) => {
      // Health inside the versioned namespace too.
      api.get("/health", async () => ({ status: "ok", service: "tel-baghdad-api", version: "v1" }));

      mount(api, "/auth", (m) =>
        registerAuthRoutes(m, {
          auth: deps.auth,
          mfa: deps.mfa,
          sessions: deps.sessions,
          authMiddleware: deps.authMiddleware,
          audit: deps.audit,
          mfaIssuer: deps.env.MFA_ISSUER,
        }),
      );
      mount(api, "/users", (m) => registerUsersRoutes(m, { db: deps.db, authMiddleware: deps.authMiddleware, audit: deps.audit }));
      mount(api, "/files", (m) => registerFilesRoutes(m, { files: deps.files, authMiddleware: deps.authMiddleware, audit: deps.audit }));
      mount(api, "/uploads", (m) => registerUploadsRoutes(m, { db: deps.db, storage: deps.storage, authMiddleware: deps.authMiddleware }));
      mount(api, "/products", (m) => registerProductsRoutes(m, { products: deps.products, authMiddleware: deps.authMiddleware }));
      mount(api, "/orders", (m) => registerOrdersRoutes(m, { orders: deps.orders, authMiddleware: deps.authMiddleware, audit: deps.audit }));
      mount(api, "/warranties", (m) => registerWarrantiesRoutes(m, { warranties: deps.warranties, authMiddleware: deps.authMiddleware, audit: deps.audit }));
      mount(api, "/repairs", (m) => registerRepairsRoutes(m, { repairs: deps.repairs, authMiddleware: deps.authMiddleware }));
      mount(api, "/installments", (m) => registerInstallmentsRoutes(m, { installments: deps.installments, authMiddleware: deps.authMiddleware }));
      mount(api, "/customers", (m) => registerCustomersRoutes(m, { customers: deps.customers, authMiddleware: deps.authMiddleware }));
      mount(api, "/coupons", (m) => registerCouponsRoutes(m, { coupons: deps.coupons, authMiddleware: deps.authMiddleware }));
      mount(api, "/inquiries", (m) => registerInquiriesRoutes(m, { db: deps.db, authMiddleware: deps.authMiddleware }));
      mount(api, "/cms", (m) => registerCmsRoutes(m, { db: deps.db, authMiddleware: deps.authMiddleware }));
      mount(api, "/analytics", (m) => registerAnalyticsRoutes(m, { db: deps.db, authMiddleware: deps.authMiddleware }));
      mount(api, "/employees", (m) => registerEmployeesRoutes(m, { db: deps.db, authMiddleware: deps.authMiddleware, audit: deps.audit }));
    },
    { prefix: "/api/v1" },
  );
}

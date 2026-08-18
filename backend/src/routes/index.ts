/**
 * routes/index.ts — assembles all module routers under /api/v1.
 */
import type { FastifyInstance } from "fastify";
import type { AppDeps } from "../app.js";
import { registerAuthRoutes } from "../auth/auth.routes.js";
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
import { registerUsersRoutes } from "../users/users.routes.js";

export function registerApiRoutes(app: FastifyInstance, deps: AppDeps): void {
  app.register(
    async (api) => {
      // Health inside the versioned namespace too.
      api.get("/health", async () => ({ status: "ok", service: "tel-baghdad-api", version: "v1" }));

      registerAuthRoutes(api, {
        auth: deps.auth,
        mfa: deps.mfa,
        sessions: deps.sessions,
        authMiddleware: deps.authMiddleware,
        audit: deps.audit,
        mfaIssuer: deps.env.MFA_ISSUER,
      });
      registerUsersRoutes(api, { db: deps.db, authMiddleware: deps.authMiddleware });
      registerFilesRoutes(api, { files: deps.files, authMiddleware: deps.authMiddleware, audit: deps.audit });
      registerUploadsRoutes(api, { db: deps.db, storage: deps.storage, authMiddleware: deps.authMiddleware });
      registerProductsRoutes(api, { products: deps.products, authMiddleware: deps.authMiddleware });
      registerOrdersRoutes(api, { orders: deps.orders, authMiddleware: deps.authMiddleware, audit: deps.audit });
      registerWarrantiesRoutes(api, { warranties: deps.warranties, authMiddleware: deps.authMiddleware, audit: deps.audit });
      registerRepairsRoutes(api, { repairs: deps.repairs, authMiddleware: deps.authMiddleware });
      registerInstallmentsRoutes(api, { installments: deps.installments, authMiddleware: deps.authMiddleware });
      registerCustomersRoutes(api, { customers: deps.customers, authMiddleware: deps.authMiddleware });
      registerCouponsRoutes(api, { coupons: deps.coupons, authMiddleware: deps.authMiddleware });
      registerInquiriesRoutes(api, { db: deps.db, authMiddleware: deps.authMiddleware });
      registerCmsRoutes(api, { db: deps.db, authMiddleware: deps.authMiddleware });
      registerAnalyticsRoutes(api, { db: deps.db, authMiddleware: deps.authMiddleware });
      registerEmployeesRoutes(api, { db: deps.db, authMiddleware: deps.authMiddleware, audit: deps.audit });
    },
    { prefix: "/api/v1" },
  );
}

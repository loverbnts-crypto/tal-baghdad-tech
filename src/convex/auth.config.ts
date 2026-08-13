import type { AuthConfig } from "convex/server";

// Authentication is fully local: Convex Auth signs the project's own
// credentials (email + password / anonymous) with the deployment's private
// key (iss = CONVEX_SITE_URL, no `kid` header) and validates them via OIDC
// discovery at `${domain}/.well-known/openid-configuration`, served by
// auth.addHttpRoutes() in convex/http.ts. There are no third-party or
// federated providers (the previous Freebuff customJwt issuer was removed).
export default {
  providers: [
    {
      domain: process.env.CONVEX_SITE_URL!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;

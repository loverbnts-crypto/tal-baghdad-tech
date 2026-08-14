import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { mintAdminResetToken } from "./adminBootstrapHttp";

const http = httpRouter();

auth.addHttpRoutes(http);

// Out-of-band one-time token minting for the legacy admin first-password
// migration (gated by the ADMIN_BOOTSTRAP_SECRET server env var).
http.route({
  path: "/mint-admin-first-password-token",
  method: "POST",
  handler: mintAdminResetToken,
});

export default http;

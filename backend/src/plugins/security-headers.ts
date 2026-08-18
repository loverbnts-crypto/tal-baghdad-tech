/**
 * plugins/security-headers.ts — strict security headers on every response.
 * The API is JSON-only (CSP is intentionally restrictive; the storefront SPA
 * has its own headers served by the platform).
 */
import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

export default fp(
  async (app: FastifyInstance, opts: { cspDefaultSrc?: string }) => {
    const cspDefaultSrc = opts.cspDefaultSrc ?? "'self'";
    const csp = [
      `default-src ${cspDefaultSrc}`,
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "form-action 'self'",
    ].join("; ");

    app.addHook("onSend", async (_request, reply) => {
      reply
        .header("Content-Security-Policy", csp)
        .header("X-Content-Type-Options", "nosniff")
        .header("X-Frame-Options", "DENY")
        .header("Referrer-Policy", "strict-origin-when-cross-origin")
        .header("Cross-Origin-Opener-Policy", "same-origin")
        .header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        .header("Cache-Control", "no-store");
      return undefined;
    });
  },
  { name: "security-headers" },
);

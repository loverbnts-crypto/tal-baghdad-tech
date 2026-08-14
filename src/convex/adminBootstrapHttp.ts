import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

/**
 * Out-of-band minting endpoint for the one-time "first password" migration.
 *
 * Only the site owner may call this: the request must carry the
 * `ADMIN_BOOTSTRAP_SECRET` server env var in the `x-bootstrap-secret`
 * header. The endpoint generates a cryptographically random token (Node
 * crypto), stores it via the INTERNAL mutation (never callable from the
 * client), and returns the token to the caller so it can be relayed to the
 * account holder privately (WhatsApp / phone / in person).
 *
 * Usage (site owner, from their own machine):
 *   curl -X POST https://<deployment>.convex.cloud/mint-admin-first-password-token \
 *        -H "Content-Type: application/json" \
 *        -H "x-bootstrap-secret: <ADMIN_BOOTSTRAP_SECRET>" \
 *        -d '{"email":"admin@example.com"}'
 */

const TOKEN_TTL_MS = 30 * 60 * 1000; // mirror of the mutation's TTL

function generateToken(): string {
  // Node's WebCrypto (available in the http-action runtime) — 32 random
  // bytes as hex = 64 characters.
  const c = globalThis.crypto;
  if (c?.randomUUID) {
    return `${c.randomUUID().replace(/-/g, "")}${c
      .randomUUID()
      .replace(/-/g, "")}`;
  }
  // Defensive fallback for very old runtimes (unlikely on Convex).
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string comparison for the bootstrap secret header. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const mintAdminResetToken = httpAction(async (ctx, request) => {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed — use POST" }, 405);
  }

  const secret = process.env.ADMIN_BOOTSTRAP_SECRET;
  if (!secret) {
    return json(
      { error: "ADMIN_BOOTSTRAP_SECRET is not configured on the server" },
      500,
    );
  }
  const provided = request.headers.get("x-bootstrap-secret") ?? "";
  if (!safeEqual(provided, secret)) {
    return json({ error: "Unauthorized" }, 401);
  }

  let email = "";
  try {
    const body = (await request.json()) as { email?: unknown };
    email = String(body?.email ?? "").trim().toLowerCase();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  if (!email) {
    return json({ error: "Missing email" }, 400);
  }

  try {
    const token = generateToken();
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    const result = await ctx.runMutation(
      internal.adminBootstrap.createAdminResetTokenInternal,
      { email, token },
    );
    return json(
      {
        ok: true,
        email: result.email,
        token,
        expiresAt,
        expiresInMinutes: TOKEN_TTL_MS / 60000,
      },
      200,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create token";
    return json({ ok: false, error: message }, 400);
  }
});

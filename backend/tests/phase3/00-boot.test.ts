/**
 * 00-boot.test.ts — the app must compose and boot on the migrated schema:
 * health probes, security headers on every response, the normalized error
 * envelope, and the store_settings singleton created at boot.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createTestApp, type TestApp } from "./harness.js";

let t: TestApp;

before(async () => {
  t = await createTestApp();
});
after(async () => {
  await t.app.close();
  await t.pool.end();
});

test("GET / — root probe responds", async () => {
  const res = await t.http("GET", "/");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json.service, "tel-baghdad-api");
  assert.equal(res.json.status, "ok");
});

test("GET /api/v1/health — versioned health responds", async () => {
  const res = await t.http("GET", "/api/v1/health");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json.status, "ok");
  assert.equal(res.json.version, "v1");
});

test("every response carries strict security headers", async () => {
  const res = await t.http("GET", "/api/v1/health");
  const h = res.json as unknown;
  void h;
  const raw = await t.app.inject({ method: "GET", url: "/api/v1/health" });
  assert.match(raw.headers["content-security-policy"] ?? "", /default-src 'self'/);
  assert.equal(raw.headers["x-content-type-options"], "nosniff");
  assert.equal(raw.headers["x-frame-options"], "DENY");
  assert.equal(raw.headers["referrer-policy"], "strict-origin-when-cross-origin");
  assert.equal(raw.headers["cross-origin-opener-policy"], "same-origin");
  assert.equal(raw.headers["cache-control"], "no-store");
  assert.ok(raw.headers["x-request-id"], "request id header present");
});

test("unknown route → 404 with the API error envelope", async () => {
  const res = await t.http("GET", "/api/v1/does-not-exist");
  assert.equal(res.statusCode, 404);
  assert.ok(res.json.error, "error envelope present");
  assert.equal(typeof res.json.error.code, "string");
  assert.ok(res.json.error.requestId, "requestId echoed");
});

test("invalid request body → 400 validation envelope with field details", async () => {
  const res = await t.http("POST", "/api/v1/auth/login", { body: { email: "not-an-email" } });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json.error.code, "validation_error");
  assert.ok(Array.isArray(res.json.details));
});

test("boot-time ensureDatabase created the store_settings singleton (number minting works)", async () => {
  const rows = await t.sql(`UPDATE store_settings SET last_order_number = last_order_number + 1 WHERE id = 1 RETURNING last_order_number`);
  assert.ok(Number(rows[0]!.last_order_number) >= 1, "singleton row exists and counter increments");
});

test("migrations applied: audit_logs table is writable via INSERT (append-only enforced at source level in Phase 2)", async () => {
  const rows = await t.sql(
    `INSERT INTO audit_logs (actor_user_id, action, resource, ip) VALUES (NULL, 'boot_test', 'system', '127.0.0.1'::inet) RETURNING id`,
  );
  assert.ok(rows[0]!.id, "audit row inserted");
});

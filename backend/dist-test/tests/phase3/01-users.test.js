/**
 * 01-users.test.ts — /api/v1/users/* self-service account endpoints.
 *
 * Covers:
 *  - unauthenticated access is rejected (401)
 *  - a user can read their OWN profile (role customer + staff both work)
 *  - a user can update their own name and customer profile
 *  - there is NO endpoint that accepts another user's id (no IDOR surface —
 *    identity always comes from the session)
 *  - role/email changes are not accepted through self-service (validation)
 *  - phone numbers are normalized/validated exactly like the storefront
 *    (Iraqi 0XXXXXXXXX format); a clash with another customer is a 409
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestApp, uniqueEmail } from "./harness.js";
let appPromise;
async function getT() {
    if (!appPromise) {
        appPromise = createTestApp().catch((err) => {
            // eslint-disable-next-line no-console
            console.error("HARNESS INIT FAILED:", err instanceof Error ? err.stack : String(err));
            throw err;
        });
    }
    return appPromise;
}
test("GET /users/me — unauthenticated → 401", async () => {
    const t = await getT();
    const res = await t.http("GET", "/api/v1/users/me");
    assert.equal(res.statusCode, 401);
    assert.equal(res.json.error.code, "unauthorized");
});
test("GET /users/me — customer reads their own profile", async () => {
    const t = await getT();
    const email = uniqueEmail("cust");
    const seeded = await t.seedUser({ email, name: "علي كريم", role: "customer", password: "secret1234" });
    const { cookie } = await t.login(email, "secret1234");
    const res = await t.http("GET", "/api/v1/users/me", { cookie });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json.user.id, seeded.id);
    assert.equal(res.json.user.email, email);
    assert.equal(res.json.user.name, "علي كريم");
    assert.equal(res.json.user.role, "customer");
});
test("GET /users/me — staff sees employee fields (role + suspension)", async () => {
    const t = await getT();
    const email = uniqueEmail("emp");
    await t.seedUser({ email, name: "موظف", role: "employee", password: "secret1234" });
    const { cookie } = await t.login(email, "secret1234");
    const res = await t.http("GET", "/api/v1/users/me", { cookie });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json.user.role, "employee");
    assert.equal(res.json.user.suspended_at, null);
    assert.ok("staff_phone" in res.json.user, "employee row joined");
});
test("PATCH /users/me — customer updates own name", async () => {
    const t = await getT();
    const email = uniqueEmail("cust");
    await t.seedUser({ email, name: "الاسم القديم", role: "customer", password: "secret1234" });
    const { cookie } = await t.login(email, "secret1234");
    const res = await t.http("PATCH", "/api/v1/users/me", {
        cookie,
        body: { name: "الاسم الجديد" },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json.ok, true);
    const me = await t.http("GET", "/api/v1/users/me", { cookie });
    assert.equal(me.json.user.name, "الاسم الجديد");
});
test("PATCH /users/me — phone is normalized and stored on the customers row", async () => {
    const t = await getT();
    const email = uniqueEmail("cust");
    const seeded = await t.seedUser({ email, name: "عميل", role: "customer", password: "secret1234" });
    // Link a customers row (as the store does at first order).
    await t.sql(`INSERT INTO customers (customer_number, user_id, phone, name) VALUES (1001, $1, '07700000001', 'عميل')`, [
        seeded.id,
    ]);
    const { cookie } = await t.login(email, "secret1234");
    // +964 international form must normalize to 0XXXXXXXXX.
    const res = await t.http("PATCH", "/api/v1/users/me", {
        cookie,
        body: { phone: "+964 770 111 2222" },
    });
    assert.equal(res.statusCode, 200, res.body);
    const rows = await t.sql(`SELECT phone FROM customers WHERE user_id = $1`, [seeded.id]);
    assert.equal(rows[0].phone, "07701112222");
});
test("PATCH /users/me — non-Iraqi phone is rejected (fails closed)", async () => {
    const t = await getT();
    const email = uniqueEmail("cust");
    await t.seedUser({ email, role: "customer", password: "secret1234" });
    const { cookie } = await t.login(email, "secret1234");
    const res = await t.http("PATCH", "/api/v1/users/me", { cookie, body: { phone: "0098912-345-678" } });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json.error.code, "invalid_phone");
});
test("PATCH /users/me — phone clash with another customer → 409", async () => {
    const t = await getT();
    const a = uniqueEmail("a");
    const b = uniqueEmail("b");
    const seededA = await t.seedUser({ email: a, role: "customer", password: "secret1234" });
    await t.seedUser({ email: b, role: "customer", password: "secret1234" });
    await t.sql(`INSERT INTO customers (customer_number, user_id, phone, name) VALUES (1002, $1, '07700000002', 'أ')`, [
        seededA.id,
    ]);
    const { cookie } = await t.login(b, "secret1234");
    await t.sql(`INSERT INTO customers (customer_number, user_id, phone, name) VALUES (1003, $1, '07700000003', 'ب')`, [
        (await t.sql(`SELECT id FROM users WHERE email = $1`, [b]))[0].id,
    ]);
    const res = await t.http("PATCH", "/api/v1/users/me", { cookie, body: { phone: "07700000002" } });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json.error.code, "phone_in_use");
});
test("self-service rejects privileged fields (role / email are admin-managed)", async () => {
    const t = await getT();
    const email = uniqueEmail("cust");
    await t.seedUser({ email, role: "customer", password: "secret1234" });
    const { cookie } = await t.login(email, "secret1234");
    // A role field in the body is unknown → validation error (never applied).
    const res = await t.http("PATCH", "/api/v1/users/me", { cookie, body: { role: "super_admin" } });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json.error.code, "validation_error");
    const me = await t.http("GET", "/api/v1/users/me", { cookie });
    assert.equal(me.json.user.role, "customer", "role unchanged");
});
test("no endpoint accepts another user's id — 404 (no IDOR surface)", async () => {
    const t = await getT();
    const email = uniqueEmail("cust");
    const other = await t.seedUser({ email: uniqueEmail("other"), role: "customer", password: "secret1234" });
    await t.seedUser({ email, role: "customer", password: "secret1234" });
    const { cookie } = await t.login(email, "secret1234");
    // There is no /users/:id route at all; a probe must 404 (and never leak).
    const res = await t.http("GET", `/api/v1/users/${other.id}`, { cookie });
    assert.equal(res.statusCode, 404);
});

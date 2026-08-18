/**
 * tests/phase3/harness.ts — shared in-memory test harness.
 *
 * Builds the FULL Fastify app (buildApp) on top of an in-memory PostgreSQL
 * (pg-mem) with all six migrations applied, so every Phase-3 test exercises
 * the real routes → services → SQL path — not mocks.
 *
 * pg-mem adaptations (production SQL is NEVER changed for tests):
 *  - `to_timestamp(double precision)` is registered (pg-mem does not ship
 *    it; real PostgreSQL has it natively). Argument resolves as float in
 *    pg-mem, hence DataType.float.
 *  - `SET LOCAL` inside txWithActor is caught by the db layer itself.
 *  - The dev mailer (NODE_ENV=test, no RESEND_API_KEY) logs OTP codes via
 *    the injected logger — the harness captures them so tests can redeem
 *    real codes through the real endpoint.
 *
 * Sandbox polyfill — THIS ENVIRONMENT ONLY:
 *  - The in-browser Node runtime used by Freebuff Web does not implement
 *    `AsyncResource.prototype.bind` (async_hooks is partially stubbed).
 *    Fastify 5.12 calls `new AsyncResource(...).bind(onDone)` for every
 *    request body parse, so without this the whole integration suite fails
 *    with "resource.bind is not a function" regardless of the code under
 *    test. Real Node (>=16) ships this method; production servers are
 *    unaffected — this patch exists solely so the tests can run inside the
 *    sandbox.
 */
import { AsyncResource } from "node:async_hooks";
if (typeof AsyncResource.prototype.bind !== "function") {
    AsyncResource.prototype.bind = function (fn) {
        if (typeof fn !== "function") {
            throw new TypeError("bind(fn): fn must be a function");
        }
        // If runInAsyncScope is available use it; otherwise plain binding is
        // sufficient for the sandbox (no async-context propagation needed).
        const scope = this.runInAsyncScope;
        if (typeof scope === "function") {
            return (...args) => scope.call(this, fn, this, ...args);
        }
        return fn.bind(this);
    };
}
import { randomUUID } from "node:crypto";
import { DataType } from "pg-mem";
import { createMemDb, setUpFromMigrations } from "../apply-migrations.js";
import { buildApp } from "../../src/app.js";
import { loadEnv } from "../../src/config/env.js";
import { passwords } from "../../src/security/passwords.js";
export async function createTestApp() {
    const mem = createMemDb();
    mem.public.registerFunction({
        name: "to_timestamp",
        args: [DataType.float],
        returns: DataType.timestamp,
        implementation: (v) => new Date(v * 1000),
    });
    const notes = [];
    setUpFromMigrations(mem, notes);
    const { Pool } = mem.adapters.createPg();
    const pool = new Pool();
    const otpCodes = [];
    const logger = {
        debug: () => undefined,
        info: (msg) => {
            const match = /OTP for ([^\s]+): (\d{6})/.exec(msg);
            if (match)
                otpCodes.push({ email: match[1], code: match[2] });
        },
        warn: () => undefined,
        error: () => undefined,
        child: () => logger,
    };
    const env = loadEnv({
        NODE_ENV: "test",
        DATABASE_URL: "postgres://test:test@127.0.0.1:5432/telbaghdad_test",
        SESSION_SECRET: "t".repeat(64),
        APP_ENC_KEY: "e".repeat(64),
        STORAGE_PROVIDER: "memory",
        RESEND_API_KEY: undefined,
        API_BASE_URL: "http://localhost",
    });
    const { app, deps } = await buildApp({ env, pool, logger, skipEnsure: false });
    const sql = async (text, params) => {
        const rows = await deps.db.query(text, params);
        return rows;
    };
    const seedUser = async ({ email, name, password, role = "customer", phone }) => {
        const hash = password ? await passwords.hash(password) : null;
        const rows = await sql(`INSERT INTO users (email, name, is_anonymous, password_hash) VALUES ($1, $2, false, $3) RETURNING id`, [email, name ?? email.split("@")[0], hash]);
        const id = String(rows[0].id);
        if (role !== "customer") {
            await sql(`INSERT INTO employees (user_id, phone, joined_at) VALUES ($1, $2, now())`, [id, phone ?? `077${String(10000000 + Math.floor(Math.random() * 89999999))}`]);
            await sql(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key = $2`, [id, role]);
        }
        return { id, email, password: password ?? "" };
    };
    const seedProduct = async ({ nameAr, price, stock = 10, warrantyMonths = 12 }) => {
        const rows = await sql(`INSERT INTO products (name_ar, price, stock_quantity, is_available, warranty_months) VALUES ($1, $2, $3, true, $4) RETURNING id`, [nameAr, price, stock, warrantyMonths]);
        return String(rows[0].id);
    };
    const suspendEmployee = async (userId) => {
        await sql(`UPDATE employees SET suspended_at = now() WHERE user_id = $1`, [userId]);
    };
    const activateEmployee = async (userId) => {
        await sql(`UPDATE employees SET suspended_at = NULL, suspended_by = NULL WHERE user_id = $1`, [userId]);
    };
    const http = async (method, path, opts = {}) => {
        const headers = { ...(opts.headers ?? {}) };
        if (opts.cookie)
            headers.cookie = `tb_session=${opts.cookie}`;
        const res = await app.inject({
            method,
            url: path,
            payload: opts.body === undefined ? undefined : JSON.stringify(opts.body),
            headers: opts.body === undefined ? headers : { ...headers, "content-type": "application/json" },
        });
        let json = null;
        if (res.body) {
            try {
                json = JSON.parse(res.body);
            }
            catch {
                json = res.body;
            }
        }
        const sessionCookie = res.cookies.find((c) => c.name === "tb_session");
        return {
            statusCode: res.statusCode,
            json,
            body: res.body,
            setCookieValue: sessionCookie?.value ?? null,
        };
    };
    const login = async (email, password) => {
        const res = await http("POST", "/api/v1/auth/login", { body: { email, password } });
        if (res.statusCode !== 200 || !res.setCookieValue) {
            throw new Error(`login failed for ${email}: HTTP ${res.statusCode} ${res.body}`);
        }
        return { cookie: res.setCookieValue, json: res.json };
    };
    return {
        app,
        deps,
        db: deps.db,
        pool,
        env,
        otpCodes,
        notes,
        seedUser,
        seedProduct,
        sql,
        suspendEmployee,
        activateEmployee,
        http,
        login,
    };
}
/** A unique email for isolated fixtures. */
export function uniqueEmail(prefix = "user") {
    return `${prefix}-${randomUUID().slice(0, 8)}@example.com`;
}

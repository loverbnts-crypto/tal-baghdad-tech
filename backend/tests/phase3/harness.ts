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

if (typeof (AsyncResource.prototype as { bind?: unknown }).bind !== "function") {
  (AsyncResource.prototype as unknown as {
    bind(fn: (...args: unknown[]) => unknown): (...args: unknown[]) => unknown;
  }).bind = function (this: AsyncResource, fn: (...args: unknown[]) => unknown) {
    if (typeof fn !== "function") {
      throw new TypeError("bind(fn): fn must be a function");
    }
    // If runInAsyncScope is available use it; otherwise plain binding is
    // sufficient for the sandbox (no async-context propagation needed).
    const scope = (
      this as AsyncResource & {
        runInAsyncScope?: (fn: (...args: unknown[]) => unknown, thisArg?: unknown, ...args: unknown[]) => unknown;
      }
    ).runInAsyncScope;
    if (typeof scope === "function") {
      return (...args: unknown[]) => scope.call(this, fn, this, ...args);
    }
    return fn.bind(this);
  };
}

import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { DataType } from "pg-mem";
import type { Pool } from "pg";

import { createMemDb, setUpFromMigrations } from "../apply-migrations.js";
import { buildApp, type AppDeps } from "../../src/app.js";
import { loadEnv, type Env } from "../../src/config/env.js";
import type { Logger } from "../../src/common/logger.js";
import type { Db } from "../../src/common/db.js";
import { passwords } from "../../src/security/passwords.js";

export interface CapturedOtp {
  email: string;
  code: string;
}

export interface SeededUser {
  id: string;
  email: string;
  password: string;
}

export interface TestApp {
  app: FastifyInstance;
  deps: AppDeps;
  db: Db;
  pool: Pool;
  env: Env;
  otpCodes: CapturedOtp[];
  notes: string[];
  /** Seed a user (optionally staff with a role) and return credentials. */
  seedUser(input: { email: string; name?: string; password?: string; role?: "customer" | "employee" | "admin" | "super_admin"; phone?: string }): Promise<SeededUser>;
  /** Seed a product and return its id. */
  seedProduct(input: { nameAr: string; price: number; stock?: number; warrantyMonths?: number }): Promise<string>;
  /** Direct SQL via the app Db (fixtures only). */
  sql(text: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
  /** Set an employee's suspended_at = now() directly (fixtures only). */
  suspendEmployee(userId: string): Promise<void>;
  /** Set an employee's suspended_at = NULL directly (fixtures only). */
  activateEmployee(userId: string): Promise<void>;
  /** HTTP helper: JSON body + optional session cookie. Returns response. */
  http(
    method: "GET" | "POST" | "PATCH" | "DELETE" | "PUT",
    path: string,
    opts?: { body?: unknown; cookie?: string; headers?: Record<string, string> },
  ): Promise<{ statusCode: number; json: any; setCookieValue?: string | null; body: string }>;
  /** Log in (password) and return the session cookie value. */
  login(email: string, password: string): Promise<{ cookie: string; json: any }>;
}

export async function createTestApp(): Promise<TestApp> {
  const mem = createMemDb();
  mem.public.registerFunction({
    name: "to_timestamp",
    args: [DataType.float],
    returns: DataType.timestamp,
    implementation: (v: number) => new Date(v * 1000),
  });

  const notes: string[] = [];
  setUpFromMigrations(mem, notes);

  const { Pool } = mem.adapters.createPg();
  const pool = new Pool();

  const otpCodes: CapturedOtp[] = [];
  const logger: Logger = {
    debug: () => undefined,
    info: (msg: string) => {
      const match = /OTP for ([^\s]+): (\d{6})/.exec(msg);
      if (match) otpCodes.push({ email: match[1]!, code: match[2]! });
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
  } as NodeJS.ProcessEnv);

  const { app, deps } = await buildApp({ env, pool, logger, skipEnsure: false });

  const sql = async (text: string, params?: unknown[]): Promise<Record<string, unknown>[]> => {
    const rows = await deps.db.query<Record<string, unknown>>(text, params);
    return rows;
  };

  const seedUser: TestApp["seedUser"] = async ({ email, name, password, role = "customer", phone }) => {
    const hash = password ? await passwords.hash(password) : null;
    const rows = await sql(
      `INSERT INTO users (email, name, is_anonymous, password_hash) VALUES ($1, $2, false, $3) RETURNING id`,
      [email, name ?? email.split("@")[0]!, hash],
    );
    const id = String(rows[0]!.id);
    if (role !== "customer") {
      await sql(
        `INSERT INTO employees (user_id, phone, joined_at) VALUES ($1, $2, now())`,
        [id, phone ?? `077${String(10000000 + Math.floor(Math.random() * 89999999))}`],
      );
      await sql(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key = $2`, [id, role]);
    }
    return { id, email, password: password ?? "" };
  };

  const seedProduct: TestApp["seedProduct"] = async ({ nameAr, price, stock = 10, warrantyMonths = 12 }) => {
    const rows = await sql(
      `INSERT INTO products (name_ar, price, stock_quantity, is_available, warranty_months) VALUES ($1, $2, $3, true, $4) RETURNING id`,
      [nameAr, price, stock, warrantyMonths],
    );
    return String(rows[0]!.id);
  };

  const suspendEmployee = async (userId: string) => {
    await sql(`UPDATE employees SET suspended_at = now() WHERE user_id = $1`, [userId]);
  };
  const activateEmployee = async (userId: string) => {
    await sql(`UPDATE employees SET suspended_at = NULL, suspended_by = NULL WHERE user_id = $1`, [userId]);
  };

  const http: TestApp["http"] = async (method, path, opts = {}) => {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    if (opts.cookie) headers.cookie = `tb_session=${opts.cookie}`;
    const res = await app.inject({
      method,
      url: path,
      payload: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      headers: opts.body === undefined ? headers : { ...headers, "content-type": "application/json" },
    });
    let json: any = null;
    if (res.body) {
      try {
        json = JSON.parse(res.body);
      } catch {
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

  const login = async (email: string, password: string) => {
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
export function uniqueEmail(prefix = "user"): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@example.com`;
}

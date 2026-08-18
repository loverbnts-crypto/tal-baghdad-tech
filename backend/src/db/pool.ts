/**
 * db/pool.ts — pg Pool creation.
 *
 * bigint (int8) values (all IQD money + counters) are parsed to JS numbers:
 * the store's magnitudes (millions of IQD, counters) stay far below 2^53, so
 * this is safe and keeps the API JSON output numeric like the current Convex
 * shapes.
 */
import pg from "pg";
import type { Env } from "../config/env.js";

export function createPool(env: Env): pg.Pool {
  // int8 (oid 20) → number. Casts any numeric-looking values; NULL passes
  // through as null.
  pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

  return new pg.Pool({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    // Fail fast when a connection cannot be established at boot instead of
    // hanging requests.
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });
}

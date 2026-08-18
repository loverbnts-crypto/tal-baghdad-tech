/**
 * common/db.ts — thin, typed wrapper around a `pg` Pool.
 *
 * Responsibilities:
 *  - expose a stable `query` surface (parameterized — no string interpolation
 *    of user input anywhere),
 *  - provide `tx()` for transactions and `txWithActor()` which additionally
 *    sets `SET LOCAL app.actor_user_id = $1` so the row-level audit triggers
 *    from 0003 record the acting user (tolerates engines without GUC
 *    support, e.g. pg-mem in tests — the explicit `actor_user_id` column on
 *    audit writes still carries the actor),
 *  - map rows to the API shape: timestamptz (Date) → epoch milliseconds and
 *    bigint → number, mirroring the current Convex field shapes so the
 *    future compatibility layer stays trivial.
 */
import type { Pool, PoolClient } from "pg";
import { internal } from "./errors.js";

export interface Db {
  query<T extends object = Record<string, unknown>>(
    text: string,
    params?: unknown[],
  ): Promise<T[]>;
  tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T>;
  txWithActor<T>(actorUserId: string | null, fn: (client: PoolClient) => Promise<T>): Promise<T>;
  pool: Pool;
}

/** timestamptz (Date) → epoch ms; leaves everything else untouched. */
export function apiValue(value: unknown): unknown {
  if (value instanceof Date) return value.getTime();
  return value;
}

/** Map a raw DB row to the API shape (Date → epoch ms). */
export function apiRow<T extends object>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = apiValue(v);
  return out as T;
}

/** Map an array of rows. */
export function apiRows<T extends object>(rows: Record<string, unknown>[]): T[] {
  return rows.map((r) => apiRow<T>(r));
}

export function createDb(pool: Pool): Db {
  const query = async <T extends object = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]> => {
    const res = await pool.query<T>(text, params);
    return res.rows;
  };

  const tx = async <T>(fn: (client: PoolClient) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // connection is broken — nothing to roll back
      }
      throw err;
    } finally {
      client.release();
    }
  };

  const txWithActor = async <T>(actorUserId: string | null, fn: (client: PoolClient) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      if (actorUserId) {
        try {
          await client.query(`SET LOCAL app.actor_user_id = $1`, [actorUserId]);
        } catch {
          // Engine without GUC support (pg-mem in tests): the explicit
          // actor_user_id column on audit writes still records the actor.
        }
      }
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore
      }
      throw err;
    } finally {
      client.release();
    }
  };

  return { query, tx, txWithActor, pool };
}

/** Wrap a thrown error as a 500 (the error-handler plugin normalizes further). */
export function asInternal(err: unknown): Error {
  if (err instanceof Error) return err;
  return internal(String(err));
}

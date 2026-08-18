/**
 * common/numbers.ts — sequential business-number minting (TB-1001, C-1001,
 * TB-INS-1001, ...), the API-layer equivalent of `next_sequence_number()`
 * from 0005_search_and_counters.sql.
 *
 * The same single-row lock is used (UPDATE ... WHERE id = 1 RETURNING), so
 * concurrent writers serialize on the singleton settings row. Plain SQL —
 * works on real PostgreSQL and on pg-mem (tests).
 */
import type { PoolClient } from "pg";
import { internal } from "./errors.js";

export type SequenceKind =
  | "orders"
  | "customers"
  | "installments"
  | "repairs"
  | "warranties"
  | "warranty_claims";

const COUNTER_COLUMN: Record<SequenceKind, string> = {
  orders: "last_order_number",
  customers: "last_customer_number",
  installments: "last_installment_number",
  repairs: "last_repair_number",
  warranties: "last_warranty_number",
  warranty_claims: "last_warranty_claim_number",
};

/** Mint the next number of a kind inside the caller's transaction. */
export async function nextSequenceNumber(client: PoolClient, kind: SequenceKind): Promise<number> {
  const column = COUNTER_COLUMN[kind];
  const res = await client.query<{ n: number }>(
    `UPDATE store_settings SET ${column} = ${column} + 1 WHERE id = 1 RETURNING ${column} AS n`,
  );
  const row = res.rows[0];
  if (!row) throw internal(`store_settings singleton row missing for sequence "${kind}"`);
  return Number(row.n);
}

/** Ensure the singleton store_settings row exists (called at app boot). */
export async function ensureSingletonSettings(client: PoolClient): Promise<void> {
  await client.query(
    `INSERT INTO store_settings (id, karbala_fee, other_fee)
     VALUES (1, 3000, 7000)
     ON CONFLICT (id) DO NOTHING`,
  );
}

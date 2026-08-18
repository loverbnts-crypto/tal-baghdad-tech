/**
 * db/ensure.ts — boot-time database hygiene, run once when the app starts.
 * Nothing destructive: only guarantees the singleton `store_settings` row
 * (id = 1) exists so number minting and shipping fees always work.
 */
import type { Db } from "../common/db.js";
import { ensureSingletonSettings } from "../common/numbers.js";

export async function ensureDatabase(db: Db): Promise<void> {
  await db.tx(async (client) => {
    await ensureSingletonSettings(client);
  });
}

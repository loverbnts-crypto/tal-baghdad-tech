import { ensureSingletonSettings } from "../common/numbers.js";
export async function ensureDatabase(db) {
    await db.tx(async (client) => {
        await ensureSingletonSettings(client);
    });
}

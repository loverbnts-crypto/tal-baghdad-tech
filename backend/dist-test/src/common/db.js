import { internal } from "./errors.js";
/** timestamptz (Date) → epoch ms; leaves everything else untouched. */
export function apiValue(value) {
    if (value instanceof Date)
        return value.getTime();
    return value;
}
/** Map a raw DB row to the API shape (Date → epoch ms). */
export function apiRow(row) {
    const out = {};
    for (const [k, v] of Object.entries(row))
        out[k] = apiValue(v);
    return out;
}
/** Map an array of rows. */
export function apiRows(rows) {
    return rows.map((r) => apiRow(r));
}
export function createDb(pool) {
    const query = async (text, params) => {
        const res = await pool.query(text, params);
        return res.rows;
    };
    const tx = async (fn) => {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const result = await fn(client);
            await client.query("COMMIT");
            return result;
        }
        catch (err) {
            try {
                await client.query("ROLLBACK");
            }
            catch {
                // connection is broken — nothing to roll back
            }
            throw err;
        }
        finally {
            client.release();
        }
    };
    const txWithActor = async (actorUserId, fn) => {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            if (actorUserId) {
                try {
                    await client.query(`SET LOCAL app.actor_user_id = $1`, [actorUserId]);
                }
                catch {
                    // Engine without GUC support (pg-mem in tests): the explicit
                    // actor_user_id column on audit writes still records the actor.
                }
            }
            const result = await fn(client);
            await client.query("COMMIT");
            return result;
        }
        catch (err) {
            try {
                await client.query("ROLLBACK");
            }
            catch {
                // ignore
            }
            throw err;
        }
        finally {
            client.release();
        }
    };
    return { query, tx, txWithActor, pool };
}
/** Wrap a thrown error as a 500 (the error-handler plugin normalizes further). */
export function asInternal(err) {
    if (err instanceof Error)
        return err;
    return internal(String(err));
}

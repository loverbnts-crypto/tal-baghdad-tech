import { internal } from "./errors.js";
const COUNTER_COLUMN = {
    orders: "last_order_number",
    customers: "last_customer_number",
    installments: "last_installment_number",
    repairs: "last_repair_number",
    warranties: "last_warranty_number",
    warranty_claims: "last_warranty_claim_number",
};
/** Mint the next number of a kind inside the caller's transaction. */
export async function nextSequenceNumber(client, kind) {
    const column = COUNTER_COLUMN[kind];
    const res = await client.query(`UPDATE store_settings SET ${column} = ${column} + 1 WHERE id = 1 RETURNING ${column} AS n`);
    const row = res.rows[0];
    if (!row)
        throw internal(`store_settings singleton row missing for sequence "${kind}"`);
    return Number(row.n);
}
/** Ensure the singleton store_settings row exists (called at app boot). */
export async function ensureSingletonSettings(client) {
    await client.query(`INSERT INTO store_settings (id, karbala_fee, other_fee)
     VALUES (1, 3000, 7000)
     ON CONFLICT (id) DO NOTHING`);
}

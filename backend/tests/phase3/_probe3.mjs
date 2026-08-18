import { createMemDb, setUpFromMigrations } from "../apply-migrations.js";

const db = createMemDb();
const notes = [];
setUpFromMigrations(db, notes);
console.log("migration notes:", notes.length);

const { Pool } = db.adapters.createPg();
const pool = new Pool();
const client = await pool.connect();
try {
  // 1. basic DML through Pool
  const r = await client.query(
    `INSERT INTO users (email, is_anonymous) VALUES ($1, $2) RETURNING id, email, created_at`,
    ["a@b.com", false],
  );
  console.log("row:", JSON.stringify(r.rows[0], (k, v) => (v instanceof Date ? v.toISOString() : v)));
  console.log("id type:", typeof r.rows[0].id, "created_at is Date:", r.rows[0].created_at instanceof Date);

  // 2. store_settings singleton + UPDATE ... RETURNING (number minting)
  await client.query(`INSERT INTO store_settings (id, karbala_fee, other_fee) VALUES (1, 3000, 7000) ON CONFLICT (id) DO NOTHING`);
  const seq = await client.query(
    `UPDATE store_settings SET last_order_number = last_order_number + 1 WHERE id = 1 RETURNING last_order_number`,
  );
  console.log("seq value:", seq.rows[0].last_order_number, typeof seq.rows[0].last_order_number);

  // 3. SET LOCAL in a transaction
  try {
    await client.query("BEGIN");
    await client.query(`SET LOCAL app.actor_user_id = $1`, ["11111111-1111-1111-1111-111111111111"]);
    await client.query(`INSERT INTO audit_logs (actor_user_id, action, resource) VALUES ($1, 'test', 'users')`, ["11111111-1111-1111-1111-111111111111"]);
    await client.query("COMMIT");
    const a = await client.query(`SELECT count(*)::int AS c FROM audit_logs`);
    console.log("audit rows after SET LOCAL:", a.rows[0].c);
  } catch (e) {
    console.log("SET LOCAL FAILED:", e.message?.slice(0, 120));
  }

  // 4. money as bigint roundtrip
  const m = await client.query(`SELECT 250000::bigint AS price, 1000000 * 3 AS total`);
  console.log("bigint values:", m.rows[0].price, m.rows[0].total);

  // 5. ON CONFLICT DO NOTHING + jsonb
  const j = await client.query(`INSERT INTO app_settings (key, value) VALUES ('k', $1) ON CONFLICT (key) DO NOTHING RETURNING value`, [JSON.stringify({ a: 1 })]);
  console.log("jsonb:", JSON.stringify(j.rows[0]?.value ?? null));

  // 6. inet column
  const ip = await client.query(`SELECT $1::inet AS ip`, ["127.0.0.1"]);
  console.log("inet:", ip.rows[0].ip);

  // 7. enum insert
  const en = await client.query(`SELECT 'employee'::user_role AS r`);
  console.log("enum:", en.rows[0].r);

  // 8. roles / permissions seed visible?
  const roles = await client.query(`SELECT count(*)::int AS c FROM roles`);
  const perms = await client.query(`SELECT count(*)::int AS c FROM permissions`);
  console.log("roles:", roles.rows[0].c, "permissions:", perms.rows[0].c);
} catch (e) {
  console.error("PROBE ERROR:", e.message);
} finally {
  client.release();
  await pool.end();
}

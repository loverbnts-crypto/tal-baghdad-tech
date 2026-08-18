import { newDb, DataType } from "pg-mem";
import { randomUUID } from "node:crypto";

const db = newDb();
db.public.registerFunction({
  name: "gen_random_uuid",
  returns: DataType.uuid,
  implementation: () => randomUUID(),
  impure: true,
});
const { Client } = db.adapters.createPg();
const client = new Client();

await client.connect();
try {
  await client.query(`CREATE TABLE t (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    amount bigint NOT NULL DEFAULT 0,
    ip inet,
    at timestamptz NOT NULL DEFAULT now(),
    flag boolean NOT NULL DEFAULT false
  )`);

  // 1. INSERT ... RETURNING
  const r1 = await client.query(
    `INSERT INTO t (name, amount, ip, flag) VALUES ($1, $2, $3, $4) RETURNING *`,
    ["ali", 250000, "127.0.0.1", true],
  );
  console.log("RETURNING row:", JSON.stringify(r1.rows[0], (k, v) => (v instanceof Date ? `Date(${v.toISOString()})` : v)));
  console.log("typeof amount:", typeof r1.rows[0].amount);
  console.log("typeof flag:", typeof r1.rows[0].flag);
  console.log("at instanceof Date:", r1.rows[0].at instanceof Date);
  console.log("id type:", typeof r1.rows[0].id);

  // 2. WHERE id = $1 (uuid col vs string param)
  const id = r1.rows[0].id;
  const r2 = await client.query(`SELECT * FROM t WHERE id = $1`, [id]);
  console.log("uuid equality rows:", r2.rowCount);

  // 3. ON CONFLICT DO UPDATE
  const r3 = await client.query(
    `INSERT INTO t (id, name) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name RETURNING name`,
    [id, "ali-2"],
  );
  console.log("upsert name:", r3.rows[0].name);

  // 4. now() comparison and Date param
  const r4 = await client.query(`SELECT * FROM t WHERE at <= now() AND at >= $1`, [new Date(Date.now() - 60000)]);
  console.log("date param rows:", r4.rowCount);

  // 5. ILIKE
  const r5 = await client.query(`SELECT * FROM t WHERE name ILIKE '%ALI%'`);
  console.log("ilike rows:", r5.rowCount);

  // 6. bigint arithmetic
  const r6 = await client.query(`SELECT amount + 5 AS x FROM t`);
  console.log("bigint arith typeof:", typeof r6.rows[0].x, r6.rows[0].x);

  // 7. multi-statement single call (BEGIN ... ROLLBACK)
  try {
    await client.query(`BEGIN; INSERT INTO t (name, amount) VALUES ('temp', 1); ROLLBACK;`);
  } catch (e) {
    console.log("multi-stmt BEGIN/ROLLBACK FAILED:", e.message?.slice(0, 80));
  }
  const r7 = await client.query(`SELECT count(*)::int AS n FROM t`);
  console.log("count after rollback:", r7.rows[0].n);

  // 8. jsonb
  await client.query(`ALTER TABLE t ADD COLUMN meta jsonb NOT NULL DEFAULT '[]'::jsonb`);
  const r8 = await client.query(`UPDATE t SET meta = $1 RETURNING meta`, [JSON.stringify([{ a: 1 }])]);
  console.log("jsonb roundtrip:", JSON.stringify(r8.rows[0].meta));

  // 9. count type
  console.log("count type:", typeof r7.rows[0].n);
} catch (e) {
  console.error("PROBE ERROR:", e.message);
} finally {
  await client.end();
}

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
  await client.query(`CREATE TABLE t (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text)`);
  await client.query(`INSERT INTO t (name) VALUES ('keep')`);

  // backup BEFORE the failed tx
  const before = db.backup();

  // simulate a tx that inserts then "rolls back"
  await client.query(`INSERT INTO t (name) VALUES ('temp')`);
  const countAfterInsert = (await client.query(`SELECT count(*)::int AS n FROM t`)).rows[0].n;
  db.restore(before);

  const countAfterRestore = (await client.query(`SELECT count(*)::int AS n FROM t`)).rows[0].n;
  const names = (await client.query(`SELECT name FROM t ORDER BY name`)).rows.map((r) => r.name);
  console.log("count after insert:", countAfterInsert);
  console.log("count after restore:", countAfterRestore);
  console.log("names:", names);

  // Date param insert into timestamptz
  await client.query(`ALTER TABLE t ADD COLUMN at timestamptz`);
  await client.query(`UPDATE t SET at = $1 WHERE name = 'keep'`, [new Date("2026-01-01T00:00:00Z")]);
  const back = (await client.query(`SELECT at FROM t WHERE name = 'keep'`)).rows[0].at;
  console.log("date roundtrip:", back instanceof Date ? back.toISOString() : String(back));
} catch (e) {
  console.error("PROBE ERROR:", e.message);
} finally {
  await client.end();
}

import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { createMemDb, transformForPgMem, splitStatements, readMigration } = mod;

const db = createMemDb();
const stmts = splitStatements(transformForPgMem(readMigration("0001_init_schema.sql")));
const existing = new Set();
let brokenAt = null;

for (let i = 0; i < stmts.length; i++) {
  const s = stmts[i];
  const create = /^CREATE TABLE (\w+)/.exec(s);
  let threw = null;
  try {
    db.public.none(s);
  } catch (e) {
    threw = String(e.message || e).slice(0, 60).replace(/\n/g, " ");
  }
  if (create) {
    const t = create[1];
    try {
      db.public.one(`SELECT * FROM ${t} LIMIT 1`);
      existing.add(t);
    } catch {
      if (!brokenAt && !threw) brokenAt = { i, table: t };
    }
  }
  if (threw && brokenAt === null && /^CREATE (TABLE|INDEX)/.test(s)) {
    // an index failing because its table vanished — first visible symptom
  }
  if (i < 45 || (create && (existing.has(create[1]) === false))) {
    const label = create ? `CREATE TABLE ${create[1]}` : s.slice(0, 44).replace(/\n/g, " ");
    console.log(`#${i} ${threw ? "THROW " : "ok    "} ${label} ${threw ? "— " + threw : ""}`);
  }
}
console.log("\nexisting tables (" + existing.size + "):", [...existing].join(", "));
console.log("first silently-vanished table:", brokenAt ? `#${brokenAt.i} ${brokenAt.table}` : "(none)");

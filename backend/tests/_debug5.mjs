import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { createMemDb, transformForPgMem, splitStatements, readMigration } = mod;

const db = createMemDb();
let stmts = splitStatements(transformForPgMem(readMigration("0001_init_schema.sql")));
stmts = stmts.filter((s) => !/^(BEGIN|COMMIT)\s*$/.test(s));
const created = [];
let throws = 0;
for (const s of stmts) {
  const m = /^CREATE TABLE (\w+)/.exec(s);
  if (m) created.push(m[1]);
  try {
    db.public.none(s);
  } catch (e) {
    throws++;
    console.log(`THROW: ${s.slice(0, 60)}... (${String(e.message || e).slice(0, 60)})`);
  }
}
const missing = created.filter((t) => {
  try {
    db.public.one(`SELECT * FROM ${t} LIMIT 1`);
    return false;
  } catch {
    return true;
  }
});
console.log(`tables created: ${created.length}, missing: ${missing.length}`, missing.length ? "— " + missing.join(", ") : "");
console.log(`statements throwing: ${throws}`);

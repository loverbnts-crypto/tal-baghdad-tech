import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { createMemDb, transformForPgMem, splitStatements, readMigration } = mod;

const db = createMemDb();
let stmts = splitStatements(transformForPgMem(readMigration("0001_init_schema.sql")));
stmts = stmts.filter((s) => !/^(BEGIN|COMMIT)\s*$/.test(s));
const lines = [];
for (let i = 0; i < stmts.length; i++) {
  const s = stmts[i];
  let out = "ok";
  try {
    db.public.none(s);
  } catch (e) {
    out = "THROW " + String(e.message || e).slice(0, 80).replace(/\n/g, " ");
  }
  lines.push(`#${i} ${out}\n  ${s.replace(/\n/g, " ").slice(0, 130)}`);
}
// final state
const created = stmts.filter((s) => /^CREATE TABLE/.test(s)).map((s) => /^CREATE TABLE (\w+)/.exec(s)[1]);
const missing = created.filter((t) => {
  try {
    db.public.one(`SELECT * FROM ${t} LIMIT 1`);
    return false;
  } catch {
    return true;
  }
});
lines.push(`\nEXISTING: ${created.filter((t) => !missing.includes(t)).join(", ")}`);
lines.push(`MISSING: ${missing.join(", ")}`);
writeFileSync("backend/tests/_trace.txt", lines.join("\n"));
console.log("trace written:", lines.length, "lines; missing:", missing.length);

import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { createMemDb, transformForPgMem, splitStatements, readMigration } = mod;

// 1) minimal persistence check
{
  const db = createMemDb();
  db.public.none("CREATE TABLE a (id uuid PRIMARY KEY DEFAULT gen_random_uuid())");
  const exists = (t) => {
    try {
      db.public.one(`SELECT * FROM ${t} LIMIT 1`);
      return true;
    } catch {
      return false;
    }
  };
  console.log("minimal table persists:", exists("a"));
}

// 2) statement-by-statement through 0001
{
  const db = createMemDb();
  const stmts = splitStatements(transformForPgMem(readMigration("0001_init_schema.sql")));
  console.log("total statements:", stmts.length);
  let bad = 0;
  for (let i = 0; i < stmts.length; i++) {
    const s = stmts[i];
    const kind = /^(CREATE TYPE|CREATE TABLE|CREATE INDEX|BEGIN|COMMIT)/.exec(s)?.[1] || "OTHER";
    try {
      db.public.none(s);
      const m = /^CREATE TABLE (\w+)/.exec(s);
      if (m) {
        let ok = true;
        try {
          db.public.one(`SELECT * FROM ${m[1]} LIMIT 1`);
        } catch {
          ok = false;
        }
        if (!ok) {
          console.log(`#${i} [${kind}] ${m[1]} — MISSING`);
          bad++;
        }
      }
    } catch (e) {
      console.log(`#${i} [${kind}] FAIL: ${String(e.message || e).slice(0, 100)}`);
      bad++;
    }
  }
  console.log("failures:", bad, "of", stmts.length);
}

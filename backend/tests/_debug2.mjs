import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { createMemDb, transformForPgMem, splitStatements, readMigration } = mod;

// Is none() async?
{
  const db = createMemDb();
  const r = db.public.none("CREATE TABLE a (id uuid PRIMARY KEY DEFAULT gen_random_uuid())");
  console.log("none() returns promise?", r instanceof Promise, "| is thenable?", r && typeof r.then === "function");
  try {
    db.public.one("SELECT * FROM a LIMIT 1");
    console.log("sync visible: yes");
  } catch (e) {
    console.log("sync visible: NO —", String(e.message).slice(0, 60));
  }
}

// What if we await every statement?
{
  const db = createMemDb();
  const stmts = splitStatements(transformForPgMem(readMigration("0001_init_schema.sql")));
  let bad = 0;
  for (let i = 0; i < stmts.length; i++) {
    const s = stmts[i];
    try {
      const r = db.public.none(s);
      if (r && typeof r.then === "function") await r;
      const m = /^CREATE TABLE (\w+)/.exec(s);
      if (m) {
        try {
          db.public.one(`SELECT * FROM ${m[1]} LIMIT 1`);
        } catch {
          console.log(`#${i} ${m[1]} — MISSING after await`);
          bad++;
        }
      }
    } catch (e) {
      console.log(`#${i} FAIL: ${String(e.message || e).slice(0, 80)}`);
      bad++;
    }
  }
  console.log("AWAITED failures:", bad, "of", stmts.length);
}

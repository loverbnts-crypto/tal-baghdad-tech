import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { splitStatements } = mod;

const cases = {
  "two simple tables": "CREATE TABLE a (id uuid);\nCREATE TABLE b (id uuid);",
  "type then table": "CREATE TYPE r AS ENUM ('customer', 'employee', 'admin', 'super_admin');\n\nCREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid());",
  "type with 4 values then 2 tables": "CREATE TYPE r AS ENUM ('customer', 'employee', 'admin', 'super_admin');\n\nCREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid());\n\nCREATE TABLE sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid());",
  "table with inline comment": "CREATE TABLE users (\n  id uuid PRIMARY KEY,\n  email text UNIQUE, -- normalized lowercase\n);",
  "comment block then table": "-- =====\n-- 1) SECTION\n-- =====\n\nCREATE TABLE users (id uuid PRIMARY KEY);",
  "comment with dash then table": "-- `employees` — accounts and employee records are separated by design.\n\nCREATE TABLE users (id uuid PRIMARY KEY);",
};
for (const [name, sql] of Object.entries(cases)) {
  const out = splitStatements(sql);
  console.log(`\n[${name}] -> ${out.length} stmt(s)`);
  out.forEach((s, i) => console.log(`  ${i}: ${s.slice(0, 60)}`));
}

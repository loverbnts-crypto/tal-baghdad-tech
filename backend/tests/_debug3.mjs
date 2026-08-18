import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { createMemDb } = mod;

const exists = (db, t) => {
  try {
    db.public.one(`SELECT * FROM ${t} LIMIT 1`);
    return true;
  } catch {
    return false;
  }
};

function run(label, stmts) {
  const db = createMemDb();
  const log = [];
  for (const s of stmts) {
    try {
      db.public.none(s);
      log.push("ok");
    } catch (e) {
      log.push("THROW:" + String(e.message || e).slice(0, 50).replace(/\n/g, " "));
    }
  }
  const tables = (stmts.filter((s) => /^CREATE TABLE/.test(s)).map((s) => /^CREATE TABLE (\w+)/.exec(s)[1]));
  const missing = tables.filter((t) => !exists(db, t));
  console.log(`\n${label}`);
  console.log("  statements:", log.join(" | "));
  console.log("  missing tables:", missing.length ? missing.join(", ") : "(none)");
}

const users = "CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE, is_anonymous boolean NOT NULL DEFAULT false)";
const sessionsPlain = "CREATE TABLE sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, token_hash text NOT NULL UNIQUE)";
const sessionsInet = "CREATE TABLE sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, ip inet)";
const sessionsSelf = "CREATE TABLE sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, rotated_from uuid REFERENCES sessions(id) ON DELETE SET NULL)";
const sessionsCheck = "CREATE TABLE sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, CHECK (expires_at > created_at))";
const idx = "CREATE INDEX idx_s ON sessions(user_id)";
const idxPartial = "CREATE INDEX idx_s ON sessions(user_id) WHERE revoked_at IS NULL";

run("A: plain FK", [users, sessionsPlain, idx]);
run("B: + inet", [users, sessionsInet, "CREATE INDEX idx_s ON sessions(user_id)"]);
run("C: + self-ref FK", [users, sessionsSelf, "CREATE INDEX idx_s ON sessions(user_id)"]);
run("D: + CHECK with DEFAULT now()", [users, sessionsCheck, idx]);
run("E: users index inline + UNIQUE then another table", [users, "CREATE TABLE roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), key text NOT NULL UNIQUE, label text NOT NULL)", "CREATE INDEX idx_r ON roles(key)"]);
run("F: partial index on column after table create", [users, "CREATE TABLE sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, revoked_at timestamptz, expires_at timestamptz)", "CREATE INDEX idx_s_live ON sessions(user_id) WHERE revoked_at IS NULL AND expires_at > now()"]);

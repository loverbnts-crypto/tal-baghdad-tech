// In-memory PostgreSQL harness (pg-mem) for the Phase 2 migrations.
//
// Verified pg-mem facts (probed before writing this suite):
//   * only SINGLE statements per call are reliable — everything is split
//   * gen_random_uuid() must be registered with `impure: true` — pg-mem
//     otherwise memoizes the function result, handing every seeded row the
//     SAME id (real PostgreSQL evaluates the DEFAULT per row). Fixtures that
//     do not rely on the DEFAULT still pass explicit UUIDs from JS.
//   * triggers (BEFORE UPDATE/DELETE/TRUNCATE) are NOT fired — the
//     append-only audit and updated_at behaviors are asserted at source level
//     here and will be exercised against real PostgreSQL in a later phase
//   * CREATE ROLE/GRANT/REVOKE, CREATE EXTENSION, GENERATED ALWAYS AS
//     IDENTITY, DO $$ blocks, pg_trgm opclasses, RETURNING … INTO,
//     WITH … INSERT and scalar subqueries in INSERT … SELECT are not
//     supported — transformed or skipped, each recorded in the notes
//   * pg-mem maps INSERT … SELECT target columns BY NAME of the select
//     columns: two select columns with the same name (e.g. `id`, `id`) both
//     feed the FIRST target. The rewritten seeds alias their columns to
//     unique names so role_id/permission_id receive the right values.
//
// Every constraint that matters (FK + RESTRICT/CASCADE/SET NULL, CHECK,
// UNIQUE, ENUM, NOT NULL, identity, transactions) IS fully exercised.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { newDb, DataType } from "pg-mem";
import { randomUUID } from "node:crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS_DIR = join(__dirname, "..", "migrations");

export function readMigration(name) {
  return readFileSync(join(MIGRATIONS_DIR, name), "utf8");
}

export function createMemDb() {
  const db = newDb();
  db.public.registerFunction({
    name: "gen_random_uuid",
    returns: DataType.uuid,
    implementation: () => randomUUID(),
    // Real PostgreSQL evaluates DEFAULT gen_random_uuid() per row. pg-mem
    // caches registered function results unless marked impure — without this,
    // multi-row seeds (roles, permissions) get one shared id and violate
    // roles_pkey / permissions_pkey.
    impure: true,
  });
  return db;
}

// Transform only constructs pg-mem cannot parse; all constraints stay
// byte-identical to the production migration.
export function transformForPgMem(sql) {
  return sql
    .replace(/CREATE EXTENSION[^;]+;/gi, "")
    .replace(/bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY/g, "BIGSERIAL PRIMARY KEY")
    .replace(/bigint GENERATED ALWAYS AS IDENTITY/g, "BIGSERIAL")
    .replace(/DEFAULT ('[^']*')::jsonb/g, "DEFAULT $1")
    // pg-mem does not support WITH … INSERT, and mis-types the scalar
    // subquery `(SELECT id FROM roles WHERE key = 'X')` as uuid[] in
    // INSERT … SELECT. Rewrite the three role_permissions seeds to an
    // equivalent JOIN form for the in-memory run only — the production
    // migration keeps its original SQL byte-for-byte. The select columns are
    // aliased to unique names because pg-mem maps INSERT targets by select
    // column name (two `id`s would both feed role_id), and the now-ambiguous
    // unqualified `key` filters are qualified as `p.key`.
    .replace(/WITH all_perms AS \([\s\S]*?(INSERT INTO role_permissions)/, "$1")
    .replace(
      /SELECT \(SELECT id FROM roles WHERE key = '(\w+)'\), id FROM permissions\b/g,
      "SELECT r.id AS rid, p.id AS pid FROM roles r JOIN permissions p ON r.key = '$1'",
    )
    .replace(/\bkey (NOT LIKE|NOT IN|IN)/g, "p.key $1");
}

// Split a SQL script into individual statements, respecting dollar-quoted
// bodies ($$ ... $$), string literals ('', with '' escapes) and comments.
// Comments are SKIPPED entirely (never appended to the buffer) so a
// statement preceded by a comment block is not accidentally discarded.
export function splitStatements(sql) {
  const statements = [];
  let current = "";
  let i = 0;
  const len = sql.length;
  let dollarTag = null;
  while (i < len) {
    if (dollarTag) {
      current += sql[i];
      if (sql.startsWith(dollarTag, i)) {
        current += dollarTag.slice(1);
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      i++;
      continue;
    }
    const m = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(i));
    if (m) {
      dollarTag = m[0];
      current += sql[i];
      i++;
      continue;
    }
    if (sql[i] === "-" && sql[i + 1] === "-") {
      while (i < len && sql[i] !== "\n") i++;
      continue;
    }
    if (sql[i] === "'") {
      current += sql[i];
      i++;
      while (i < len) {
        current += sql[i];
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            current += sql[i + 1];
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (sql[i] === ";") {
      const stmt = current.trim();
      if (stmt) statements.push(stmt);
      current = "";
      i++;
      continue;
    }
    current += sql[i];
    i++;
  }
  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

// Apply statements one at a time. failFast throws on the first failure
// (used for 0001/0002, where a failure is a real DDL error).
export function applyStatements(db, sql, { failFast = false } = {}) {
  const applied = [];
  const skipped = [];
  for (const stmt of splitStatements(sql)) {
    try {
      db.public.none(stmt);
      applied.push(stmt);
    } catch (err) {
      if (failFast) throw err;
      skipped.push({ statement: stmt, error: String(err.message || err).slice(0, 200) });
    }
  }
  return { applied, skipped };
}

export function setUpFromMigrations(db, notes) {
  const r1 = applyStatements(db, transformForPgMem(readMigration("0001_init_schema.sql")), { failFast: true });
  notes.push(`0001: ${r1.applied.length} statements applied (identity→BIGSERIAL, jsonb defaults de-cast for pg-mem).`);

  const r2 = applyStatements(db, transformForPgMem(readMigration("0002_seed_rbac.sql")), { failFast: true });
  notes.push(`0002: ${r2.applied.length} statements applied (RBAC seed; WITH-CTE stripped + scalar subqueries rewritten as JOINs with aliased columns for pg-mem only).`);

  const r3 = applyStatements(db, transformForPgMem(readMigration("0003_audit_and_triggers.sql")));
  notes.push(`0003: ${r3.applied.length} applied, ${r3.skipped.length} skipped (DO $$ blocks + plpgsql triggers — pg-mem never fires triggers; append-only audit & updated_at are asserted at source level here, runtime-verified against real PostgreSQL in a later phase).`);

  const r4 = applyStatements(db, transformForPgMem(readMigration("0004_grants.sql")));
  notes.push(`0004: ${r4.applied.length} applied, ${r4.skipped.length} skipped (CREATE ROLE/GRANT/REVOKE not emulated — deployment-level, asserted at source level here).`);

  const r5 = applyStatements(db, transformForPgMem(readMigration("0005_search_and_counters.sql")));
  notes.push(`0005: ${r5.applied.length} applied, ${r5.skipped.length} skipped (pg_trgm GIN indexes + RETURNING … INTO not emulated — asserted at source level here).`);

  return db;
}

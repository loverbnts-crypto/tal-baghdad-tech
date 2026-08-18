/**
 * db/migrate.ts — migration runner.
 *
 * Applies backend/migrations/*.sql in filename order inside per-file
 * transactions and records each applied file in schema_migrations. Re-runs
 * are safe (already-applied files are skipped); a partially failed file
 * rolls back entirely.
 *
 * Usage:
 *   npm run migrate            # uses DATABASE_URL_MIGRATOR ?? DATABASE_URL
 *
 * The runtime `app_runtime` role (see 0004_grants.sql) cannot run DDL, so
 * migrations connect with the migrator role when supplied.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { loadEnv } from "../config/env.js";
const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, "..", "..", "migrations");
/** Split a SQL script into individual statements, respecting dollar-quoted
 *  bodies, string literals and line comments. */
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
            i += 1;
            continue;
        }
        const m = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(i));
        if (m) {
            dollarTag = m[0];
            current += sql[i];
            i += 1;
            continue;
        }
        if (sql[i] === "-" && sql[i + 1] === "-") {
            while (i < len && sql[i] !== "\n")
                i += 1;
            continue;
        }
        if (sql[i] === "'") {
            current += sql[i];
            i += 1;
            while (i < len) {
                current += sql[i];
                if (sql[i] === "'") {
                    if (sql[i + 1] === "'") {
                        current += sql[i + 1];
                        i += 2;
                        continue;
                    }
                    i += 1;
                    break;
                }
                i += 1;
            }
            continue;
        }
        if (sql[i] === ";") {
            const stmt = current.trim();
            if (stmt)
                statements.push(stmt);
            current = "";
            i += 1;
            continue;
        }
        current += sql[i];
        i += 1;
    }
    const tail = current.trim();
    if (tail)
        statements.push(tail);
    return statements;
}
async function runMigrations(connectionString, logger) {
    const client = new pg.Client({ connectionString });
    await client.connect();
    try {
        await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
         id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
         name text NOT NULL UNIQUE,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`);
        const files = readdirSync(MIGRATIONS_DIR)
            .filter((f) => f.endsWith(".sql"))
            .sort();
        if (files.length === 0) {
            logger("No migration files found — nothing to do.");
            return;
        }
        const appliedRes = await client.query(`SELECT name FROM schema_migrations`);
        const applied = new Set(appliedRes.rows.map((r) => r.name));
        let ran = 0;
        for (const file of files) {
            if (applied.has(file)) {
                logger(`skip   ${file} (already applied)`);
                continue;
            }
            const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
            const statements = splitStatements(sql);
            await client.query("BEGIN");
            try {
                for (const stmt of statements) {
                    await client.query(stmt);
                }
                await client.query(`INSERT INTO schema_migrations (name) VALUES ($1)`, [file]);
                await client.query("COMMIT");
                ran += 1;
                logger(`applied ${file} (${statements.length} statements)`);
            }
            catch (err) {
                await client.query("ROLLBACK");
                throw new Error(`Migration ${file} failed and was rolled back: ${err.message}`);
            }
        }
        logger(ran === 0 ? "Up to date." : `Applied ${ran} migration file(s).`);
    }
    finally {
        await client.end();
    }
}
// --- CLI ----------------------------------------------------------------
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/^file:\/\//, ""))) {
    const env = loadEnv();
    const connectionString = env.DATABASE_URL_MIGRATOR || env.DATABASE_URL;
    const log = (line) => console.log(line);
    runMigrations(connectionString, log).catch((err) => {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
    });
}

import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/backend/tests/apply-migrations.js").href);
const { transformForPgMem, splitStatements, readMigration } = mod;

const raw = readMigration("0001_init_schema.sql");
const transformed = transformForPgMem(raw);
const stmts = splitStatements(transformed);

console.log("statement count:", stmts.length);
const keys = [
  "CREATE TYPE user_role", "CREATE TYPE order_status", "CREATE TYPE file_kind",
  "CREATE TABLE users", "CREATE TABLE sessions", "CREATE TABLE roles",
  "CREATE TABLE permissions", "CREATE TABLE products", "CREATE TABLE orders",
  "CREATE TABLE coupon_usages", "CREATE TABLE schema_migrations",
];
for (const k of keys) {
  const inRaw = raw.includes(k);
  const inStmts = stmts.some((s) => s.startsWith(k));
  console.log(`${inRaw ? (inStmts ? "BOTH   " : "EATEN  ") : "ABSENT "} ${k}`);
}

// find the position of CREATE TABLE users in the transformed text and what precedes it
const idx = transformed.indexOf("CREATE TABLE users");
console.log("\n--- text before CREATE TABLE users ---");
console.log(transformed.slice(idx - 500, idx));
console.log("--- text of CREATE TABLE users (first 400) ---");
console.log(transformed.slice(idx, idx + 400));

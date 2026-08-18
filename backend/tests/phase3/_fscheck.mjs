import { readdirSync, existsSync } from "node:fs";
console.log("count:", readdirSync("node_modules").length);
console.log("fastify dir:", existsSync("node_modules/fastify"));
console.log("typescript dir:", existsSync("node_modules/typescript"));
console.log("pg-mem dir:", existsSync("node_modules/pg-mem"));
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
try {
  console.log("resolve fastify:", req.resolve("fastify"));
} catch (e) {
  console.log("resolve fastify FAILED:", e.message);
}
try {
  console.log("resolve tsx:", req.resolve("tsx"));
} catch (e) {
  console.log("resolve tsx FAILED:", e.message);
}
process.exit(0);

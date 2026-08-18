/**
 * server.ts — production entrypoint.
 *
 *   npm run dev    → tsx watch src/server.ts
 *   npm start      → node dist/server.js (after npm run build)
 *
 * Reads configuration from the environment (backend/.env.example documents
 * every variable NAME). The runtime connects with the least-privilege
 * app_runtime role; DDL migrations use `npm run migrate` separately.
 */
import { loadEnv } from "./config/env.js";
import { createLogger } from "./common/logger.js";
import { createPool } from "./db/pool.js";
import { buildApp } from "./app.js";
async function main() {
    const env = loadEnv();
    const logger = createLogger({ json: env.NODE_ENV === "production" });
    const pool = createPool(env);
    // Fail fast if the DB is unreachable at boot.
    await pool.query(`SELECT 1`).catch((err) => {
        logger.error("database connection failed", { error: err.message });
        process.exit(1);
    });
    const { app } = await buildApp({ env, pool, logger });
    await app.listen({ port: env.API_PORT, host: env.API_HOST });
    logger.info(`api listening`, { url: `${env.API_BASE_URL}/api/v1/health`, port: env.API_PORT });
    const shutdown = async (signal) => {
        logger.info(`received ${signal} — shutting down`);
        try {
            await app.close();
        }
        finally {
            await pool.end();
            process.exit(0);
        }
    };
    process.on("SIGINT", () => void shutdown("SIGINT"));
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
main().catch((err) => {
    // eslint-disable-next-line no-console
    console.error("fatal", err instanceof Error ? err.message : err);
    process.exit(1);
});

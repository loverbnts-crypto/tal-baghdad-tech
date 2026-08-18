/**
 * config/env.ts — validated environment configuration.
 *
 * The backend refuses to boot with invalid/missing required settings.
 * Secrets are read from process.env ONLY (the platform's Keys/API-keys UI);
 * nothing here ever touches .env files. Only variable NAMES are listed in
 * backend/.env.example — never real values.
 */
import { z } from "zod";
const boolFromString = z
    .union([z.literal("true"), z.literal("false"), z.literal("1"), z.literal("0"), z.boolean()])
    .transform((v) => v === "true" || v === "1" || v === true)
    .default(true);
const EnvSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    API_HOST: z.string().default("0.0.0.0"),
    API_BASE_URL: z.string().url().default("http://localhost:4000"),
    DATABASE_URL: z.string().min(1),
    DATABASE_URL_MIGRATOR: z.string().optional(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    // 256-bit hex keys (64 hex chars). Generated once, rotated regularly.
    SESSION_SECRET: z.string().min(32),
    APP_ENC_KEY: z.string().min(32),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    SESSION_ROTATE_AFTER_HOURS: z.coerce.number().int().min(1).max(168).default(12),
    MFA_ISSUER: z.string().default("TelBaghdad"),
    OTP_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(0).max(3600).default(90),
    RESEND_API_KEY: z.string().optional(),
    RESEND_FROM_EMAIL: z.string().default("Tel Baghdad <no-reply@telbaghdad.example>"),
    STORAGE_PROVIDER: z.enum(["memory", "s3"]).default("memory"),
    STORAGE_ENDPOINT: z.string().optional(),
    STORAGE_BUCKET: z.string().optional(),
    STORAGE_ACCESS_KEY_ID: z.string().optional(),
    STORAGE_SECRET_ACCESS_KEY: z.string().optional(),
    STORAGE_REGION: z.string().default("auto"),
    STORAGE_FORCE_PATH_STYLE: boolFromString,
    STORAGE_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(5).max(3600).default(60),
    CSP_DEFAULT_SRC: z.string().default("'self'"),
});
export function loadEnv(source = process.env) {
    const parsed = EnvSchema.safeParse(source);
    if (!parsed.success) {
        const issues = parsed.error.issues
            .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
            .join("\n");
        throw new Error(`Invalid environment configuration:\n${issues}`);
    }
    return parsed.data;
}

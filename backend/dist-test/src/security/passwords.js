/**
 * security/passwords.ts — Argon2id password hashing using hash-wasm
 * (pure WebAssembly; no native compilation needed).
 *
 * Format of a stored hash (self-describing, future-proof):
 *   argon2id$v=19$m=65536,t=3,p=4$<b64 salt>$<b64 hash>
 */
import { argon2id } from "hash-wasm";
import { randomBytes } from "node:crypto";
const PARAMS = {
    memorySize: 65_536, // 64 MiB
    iterations: 3,
    parallelism: 4,
    hashLength: 32,
    saltLength: 16,
};
export const passwords = {
    async hash(password) {
        const salt = randomBytes(PARAMS.saltLength);
        const raw = await argon2id({
            password,
            salt,
            parallelism: PARAMS.parallelism,
            iterations: PARAMS.iterations,
            memorySize: PARAMS.memorySize,
            hashLength: PARAMS.hashLength,
            outputType: "binary",
        });
        const digest = Buffer.from(raw);
        return `argon2id$v=19$m=${PARAMS.memorySize},t=${PARAMS.iterations},p=${PARAMS.parallelism}$${salt.toString("base64")}$${digest.toString("base64")}`;
    },
    async verify(stored, password) {
        const parts = stored.split("$");
        if (parts.length !== 5 || parts[0] !== "argon2id")
            return false;
        const [, , paramsStr, saltB64, hashB64] = parts;
        const m = /^m=(\d+),t=(\d+),p=(\d+)$/.exec(paramsStr ?? "");
        if (!m)
            return false;
        const salt = Buffer.from(saltB64 ?? "", "base64");
        const expected = Buffer.from(hashB64 ?? "", "base64");
        const raw = await argon2id({
            password,
            salt,
            parallelism: Number(m[3]),
            iterations: Number(m[2]),
            memorySize: Number(m[1]),
            hashLength: expected.length,
            outputType: "binary",
        });
        const actual = Buffer.from(raw);
        if (actual.length !== expected.length)
            return false;
        // timing-safe compare
        let diff = 0;
        for (let i = 0; i < actual.length; i++)
            diff |= actual[i] ^ expected[i];
        return diff === 0;
    },
};

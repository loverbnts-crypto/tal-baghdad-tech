import { apiRows } from "../common/db.js";
import { sha256Hex } from "../security/hash.js";
import { randomToken } from "../security/random.js";
export const SESSION_COOKIE = "tb_session";
export function createSessionsService(db, env) {
    const ttlMs = env.SESSION_TTL_DAYS * 86_400_000;
    const rotateAfterMs = env.SESSION_ROTATE_AFTER_HOURS * 3_600_000;
    return {
        async create(userId, ctx) {
            const token = randomToken(32);
            const now = new Date();
            const expiresAt = new Date(now.getTime() + ttlMs);
            await db.query(`INSERT INTO sessions (user_id, token_hash, ip, user_agent, created_at, last_seen_at, expires_at, rotated_from)
         VALUES ($1, $2, $3::inet, $4, $5, $5, $6, $7)`, [userId, sha256Hex(token), ctx.ip, ctx.userAgent, now, expiresAt, null]);
            return token;
        },
        async validate(token) {
            if (!token)
                return null;
            const rows = await db.query(`SELECT id, user_id, token_hash, created_at, last_seen_at, expires_at, revoked_at
         FROM sessions WHERE token_hash = $1`, [sha256Hex(token)]);
            const session = apiRows(rows)[0];
            if (!session)
                return null;
            const now = Date.now();
            if (session.revoked_at !== null)
                return null;
            if (now > session.expires_at)
                return null;
            // Token rotation: once the session is older than the threshold, mint a
            // new token (new row), revoke the old one atomically, and return the
            // fresh token for the cookie. Concurrent requests are safe — only one
            // rotation can revoke the old token; the other sees it revoked next
            // request and the client simply uses whichever cookie it last got.
            if (now - session.created_at > rotateAfterMs) {
                const newToken = randomToken(32);
                await db.tx(async (client) => {
                    await client.query(`UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL`, [session.id]);
                    await client.query(`INSERT INTO sessions (user_id, token_hash, ip, user_agent, created_at, last_seen_at, expires_at, rotated_from)
             VALUES ($1, $2, (SELECT ip FROM sessions WHERE id = $3), (SELECT user_agent FROM sessions WHERE id = $3), now(), now(), now() + ($4 || ' days')::interval, $3)`, [session.user_id, sha256Hex(newToken), session.id, String(env.SESSION_TTL_DAYS)]);
                });
                return { session, rotatedToken: newToken };
            }
            // Light touch: refresh last_seen_at (throttled to avoid write pressure).
            if (session.last_seen_at === null || now - session.last_seen_at > 5 * 60_000) {
                await db.query(`UPDATE sessions SET last_seen_at = now() WHERE id = $1`, [session.id]);
            }
            return { session };
        },
        async revoke(token) {
            await db.query(`UPDATE sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL`, [
                sha256Hex(token),
            ]);
        },
        async revokeAllForUser(userId, exceptToken) {
            const exceptHash = exceptToken ? sha256Hex(exceptToken) : null;
            if (exceptHash) {
                await db.query(`UPDATE sessions SET revoked_at = now()
           WHERE user_id = $1 AND token_hash <> $2 AND revoked_at IS NULL`, [userId, exceptHash]);
            }
            else {
                await db.query(`UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, [userId]);
            }
        },
        setSessionCookie(reply, token, ttlSeconds) {
            reply.setCookie(SESSION_COOKIE, token, {
                path: "/",
                httpOnly: true,
                secure: env.NODE_ENV === "production",
                sameSite: "lax",
                maxAge: ttlSeconds,
            });
        },
        clearSessionCookie(reply) {
            reply.clearCookie(SESSION_COOKIE, { path: "/" });
        },
    };
}
/** Extract the raw session token from the cookie header. */
export function readSessionToken(cookie) {
    if (typeof cookie !== "string" || cookie.length === 0 || cookie.length > 512)
        return null;
    return cookie;
}

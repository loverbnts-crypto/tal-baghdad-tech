import fp from "fastify-plugin";
import { randomBytes } from "node:crypto";
const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{1,64}$/;
export default fp(async (app) => {
    app.addHook("onRequest", async (request) => {
        const incoming = request.headers["x-request-id"];
        const raw = typeof incoming === "string" ? incoming : undefined;
        request.requestId = raw && SAFE_REQUEST_ID.test(raw) ? raw : randomBytes(8).toString("hex");
        request.clientIp = request.ip ?? null;
        request.clientUserAgent =
            typeof request.headers["user-agent"] === "string" ? request.headers["user-agent"].slice(0, 512) : null;
    });
    app.addHook("onSend", async (request, reply, payload) => {
        reply.header("x-request-id", request.requestId);
        return payload;
    });
}, { name: "request-context" });

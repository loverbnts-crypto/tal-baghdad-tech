import fp from "fastify-plugin";
import { ApiError, internal } from "../common/errors.js";
export default fp(async (app, opts) => {
    // Unknown routes are handled by the not-found handler, NOT the error
    // handler — without this, a 404 returns Fastify's default body instead
    // of the API error envelope.
    app.setNotFoundHandler((request, reply) => {
        return reply.status(404).send({
            error: { code: "not_found", message: "المسار غير موجود", requestId: request.requestId ?? "unknown" },
        });
    });
    app.setErrorHandler(async (err, request, reply) => {
        const requestId = request.requestId ?? "unknown";
        if (err instanceof ApiError) {
            return reply.status(err.status).send({
                error: { code: err.code, message: err.message, requestId },
                ...(err.details !== undefined ? { details: err.details } : {}),
            });
        }
        // Fastify schema validation failure (zod/ajv).
        if (err.validation) {
            return reply.status(400).send({
                error: { code: "validation_error", message: "بيانات غير صحيحة — تحقق من الحقول المطلوبة", requestId },
                details: err.validation,
            });
        }
        // Other 4xx raised by Fastify itself (404, payload too large, ...).
        if (typeof err.statusCode === "number" && err.statusCode < 500) {
            return reply.status(err.statusCode).send({ error: { code: "http_error", message: err.message || "طلب غير صالح", requestId } });
        }
        const wrapped = internal();
        opts.logger.error("unhandled error", {
            requestId,
            method: request.method,
            url: request.url,
            error: err.message,
            stack: err.stack,
        });
        return reply.status(wrapped.status).send({ error: { code: wrapped.code, message: wrapped.message, requestId } });
    });
}, { name: "error-handler" });

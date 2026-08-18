/**
 * files/files.routes.ts — /api/v1/files/*
 *
 * Every download goes through GET /files/:id/url, which:
 *  1. authenticates the caller,
 *  2. runs the server-side file-access policy (canAccessFile),
 *  3. and only then signs a SHORT-LIVED URL (default 60 s).
 *
 * There is no public bucket and no way to guess a URL: storageKeys are
 * server-generated opaque strings and fileIds alone are never sufficient.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { validate } from "../common/validate.js";
import { badRequest } from "../common/errors.js";
import type { FilesService } from "../storage/files.service.js";
import type { AuthMiddleware } from "../middleware/auth.js";
import type { AuditService } from "../audit/audit.service.js";

const RegisterBody = z.object({
  storageKey: z.string().min(1).max(512),
  originalFilename: z.string().max(255).optional().nullable(),
  mimeType: z.string().min(1).max(128),
  sizeBytes: z.number().int().min(0).max(50 * 1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional().nullable(),
  kind: z.enum(["product", "banner", "installment", "repair", "warranty", "avatar", "other"]),
  relatedKind: z.enum(["product", "banner", "installment", "repair", "warranty", "order"]).optional().nullable(),
  relatedId: z.string().min(1).max(64).optional().nullable(),
});

export function registerFilesRoutes(
  app: FastifyInstance,
  deps: { files: FilesService; authMiddleware: AuthMiddleware; audit: AuditService },
): void {
  const { files, authMiddleware, audit } = deps;

  // Optional auth: staff session resolves the actor; guests are denied by
  // the policy unless the file is their own upload (owner-only rule).
  app.get("/:id/url", { preHandler: authMiddleware.optional() }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw badRequest("معرف ملف غير صالح", "invalid_file_id");

    const result = await files.signedDownloadUrl(request.auth.user, request.auth.permissions, id, {
      filename: (request.query as { filename?: string }).filename,
    });
    await audit.write({
      actorUserId: request.auth.user?.id ?? null,
      action: "file.download",
      resource: "files",
      resourceId: result.file.id,
      details: { storageKey: result.storageKey },
      ip: request.clientIp,
      userAgent: request.clientUserAgent,
    });
    return { url: result.url, storageKey: result.storageKey, expiresAt: result.expiresAt };
  });

  // Register metadata AFTER the object was uploaded to storage. Requires the
  // files.upload permission (staff). Storefront guest uploads are handled by
  // the upload-ticket flow + request submission (see uploads.routes.ts).
  app.post("/register", { preHandler: authMiddleware.requirePermission("files.upload") }, async (request) => {
    const body = validate(RegisterBody, request.body);
    const row = await files.register({
      storageKey: body.storageKey,
      originalFilename: body.originalFilename,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
      sha256: body.sha256,
      kind: body.kind,
      uploadedBy: request.auth.user!.id,
      relatedKind: body.relatedKind,
      relatedId: body.relatedId,
    });
    return { file: { id: row.id, kind: row.kind, storageKey: row.storage_key, mimeType: row.mime_type, sizeBytes: row.size_bytes } };
  });
}

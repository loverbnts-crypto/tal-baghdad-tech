import { apiRows } from "../common/db.js";
import { forbidden, notFound, unauthorized } from "../common/errors.js";
/** Business resources whose files are staff-only. Everything else is a
 *  personal upload (avatar, repair photo submitted by the customer, ...). */
export const STAFF_FILE_KINDS = new Set(["installment", "repair", "product", "banner", "warranty", "order"]);
export function canAccessFile(user, permissions, file, ctx) {
    if (!user)
        return { allowed: false, reason: "unauthenticated" };
    if (user.suspendedAt !== null)
        return { allowed: false, reason: "suspended" };
    const kind = file.related_kind ?? "other";
    if (!STAFF_FILE_KINDS.has(kind)) {
        if (file.uploaded_by === user.id)
            return { allowed: true };
        return { allowed: false, reason: "not the file owner" };
    }
    if (!permissions.has("files.read"))
        return { allowed: false, reason: "missing files.read" };
    switch (kind) {
        case "installment": {
            const req = file.related_id ? ctx.installments.get(file.related_id) : undefined;
            if (!req)
                return { allowed: false, reason: "resource not found" };
            if (user.role === "super_admin" || user.role === "admin")
                return { allowed: true };
            if (user.role === "employee")
                return req.assigned_to === user.id ? { allowed: true } : { allowed: false, reason: "not assigned to this request" };
            return { allowed: false, reason: "customers cannot read installment files" };
        }
        case "repair": {
            const req = file.related_id ? ctx.repairs.get(file.related_id) : undefined;
            if (!req)
                return { allowed: false, reason: "resource not found" };
            if (user.role === "super_admin" || user.role === "admin")
                return { allowed: true };
            if (user.role === "employee")
                return req.technician_id === user.id ? { allowed: true } : { allowed: false, reason: "not the assigned technician" };
            return { allowed: false, reason: "customers cannot read repair files" };
        }
        case "product":
        case "banner":
        case "warranty":
        case "order":
            return { allowed: true };
        default:
            return { allowed: false, reason: "not the file owner" };
    }
}
export function createFilesService(db, storage) {
    const getById = async (id) => {
        const rows = await db.query(`SELECT id, storage_key, original_filename, mime_type, size_bytes, sha256, kind,
              uploaded_by, related_kind, related_id, status
       FROM file_metadata WHERE id = $1 AND status = 'active'`, [id]);
        return apiRows(rows)[0] ?? null;
    };
    const loadResourceContext = async () => {
        const installments = new Map();
        const repairs = new Map();
        const iRows = await db.query(`SELECT id, assigned_to FROM installment_requests WHERE deleted_at IS NULL`);
        for (const r of iRows)
            installments.set(r.id, { assigned_to: r.assigned_to });
        const rRows = await db.query(`SELECT id, technician_id FROM repair_requests WHERE deleted_at IS NULL`);
        for (const r of rRows)
            repairs.set(r.id, { technician_id: r.technician_id });
        return { installments, repairs };
    };
    return {
        async getById(id) {
            return getById(id);
        },
        async register(input) {
            const rows = await db.query(`INSERT INTO file_metadata
           (storage_key, original_filename, mime_type, size_bytes, sha256, kind, uploaded_by, related_kind, related_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, storage_key, original_filename, mime_type, size_bytes, sha256, kind,
                   uploaded_by, related_kind, related_id, status`, [
                input.storageKey,
                input.originalFilename ?? null,
                input.mimeType,
                input.sizeBytes,
                input.sha256 ?? null,
                input.kind,
                input.uploadedBy,
                input.relatedKind ?? null,
                input.relatedId ?? null,
            ]);
            const row = apiRows(rows)[0];
            if (!row)
                throw new Error("file_metadata insert returned no row");
            return row;
        },
        async signedDownloadUrl(user, permissions, fileId, opts) {
            const file = await getById(fileId);
            if (!file)
                throw notFound("الملف غير موجود", "file_not_found");
            const ctx = await loadResourceContext();
            const decision = canAccessFile(user, permissions, file, ctx);
            if (!decision.allowed) {
                if (!user)
                    throw unauthorized("يجب تسجيل الدخول أولاً", "unauthorized");
                throw forbidden("غير مصرح — لا يمكنك الوصول إلى هذا الملف", "file_denied");
            }
            const signed = await storage.getSignedUrl(file.storage_key, {
                filename: opts?.filename ?? file.original_filename ?? undefined,
            });
            return { url: signed.url, storageKey: signed.storageKey, expiresAt: signed.expiresAt, file };
        },
        async signedUploadUrl(user, permissions, kind) {
            if (!user)
                throw unauthorized();
            if (user.suspendedAt !== null)
                throw forbidden("حسابك موقوف مؤقتاً — تواصل مع الإدارة", "suspended");
            if (!permissions.has("files.upload")) {
                throw forbidden("غير مصرح — صلاحية رفع الملفات غير متاحة", "missing_permission");
            }
            const ext = kind === "product" || kind === "banner" ? "png" : "jpg";
            const storageKey = storage.newObjectKey(ext);
            const { uploadUrl, expiresAt } = await storage.getUploadUrl(storageKey, { contentType: "image/*" });
            return { uploadUrl, storageKey, expiresAt };
        },
    };
}

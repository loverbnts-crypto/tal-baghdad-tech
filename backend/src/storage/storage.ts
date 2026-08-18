/**
 * storage/storage.ts — Private Object Storage abstraction.
 *
 * Contract (from the Phase 2 design):
 *  - Objects live in PRIVATE storage. PostgreSQL stores only opaque
 *    `storage_key`s + metadata — never public URLs.
 *  - The API issues short-lived, single-purpose signed URLs AFTER a
 *    server-side authorization check (see storage/files.service.ts).
 *  - Knowing a storageKey/fileId alone yields nothing.
 *
 * Providers:
 *  - memory: in-memory Map for development/tests (no network).
 *  - s3: S3-compatible (AWS S3, MinIO, R2, ...) via @aws-sdk/client-s3 +
 *    @aws-sdk/s3-request-presigner. The bucket MUST be private.
 */
import { randomBytes } from "node:crypto";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Env } from "../config/env.js";

export interface SignedUrl {
  url: string;
  storageKey: string;
  expiresAt: number; // epoch ms
}

export interface UploadTicketUrl {
  uploadUrl: string;
  storageKey: string;
  expiresAt: number;
}

export interface StorageProvider {
  /** Server-generated opaque object key (never client-chosen). */
  newObjectKey(ext?: string): string;
  /** Short-lived GET URL — the caller has already been authorized. */
  getSignedUrl(storageKey: string, opts?: { filename?: string; ttlSeconds?: number }): Promise<SignedUrl>;
  /** Short-lived PUT URL — the caller has already been authorized + ticketed. */
  getUploadUrl(storageKey: string, opts?: { contentType?: string; ttlSeconds?: number }): Promise<UploadTicketUrl>;
  /** Whether an object exists (used by the register endpoint). */
  exists(storageKey: string): Promise<boolean>;
}

const KEY_CHARSET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function randomObjectKey(ext?: string): string {
  const raw = Array.from({ length: 24 }, () => KEY_CHARSET[randomBytes(1)[0]! % KEY_CHARSET.length]).join("");
  return ext ? `${raw}.${ext.replace(/[^a-z0-9.]/gi, "").toLowerCase()}` : raw;
}

export function createStorageProvider(env: Env): StorageProvider {
  if (env.STORAGE_PROVIDER === "s3") {
    return createS3Provider(env);
  }
  return createMemoryProvider(env);
}

// --- in-memory (dev/test) -------------------------------------------------

function createMemoryProvider(env: Env): StorageProvider {
  const objects = new Map<string, Buffer>();
  const now = () => Date.now();

  return {
    newObjectKey: (ext) => randomObjectKey(ext),

    async getSignedUrl(storageKey, opts) {
      const ttl = opts?.ttlSeconds ?? env.STORAGE_SIGNED_URL_TTL_SECONDS;
      const expiresAt = now() + ttl * 1000;
      const token = randomBytes(16).toString("hex");
      const filename = opts?.filename ? `&filename=${encodeURIComponent(opts.filename)}` : "";
      // The memory provider stores nothing sensitive; the "URL" is opaque.
      return { url: `memory://${storageKey}?exp=${expiresAt}&t=${token}${filename}`, storageKey, expiresAt };
    },

    async getUploadUrl(storageKey, opts) {
      const ttl = opts?.ttlSeconds ?? env.STORAGE_SIGNED_URL_TTL_SECONDS;
      const expiresAt = now() + ttl * 1000;
      const token = randomBytes(16).toString("hex");
      return {
        uploadUrl: `memory-upload://${storageKey}?exp=${expiresAt}&t=${token}`,
        storageKey,
        expiresAt,
      };
    },

    async exists(storageKey) {
      return objects.has(storageKey);
    },
  };
}

// --- S3-compatible --------------------------------------------------------

function createS3Provider(env: Env): StorageProvider {
  if (!env.STORAGE_BUCKET) {
    throw new Error("STORAGE_PROVIDER=s3 requires STORAGE_BUCKET (and credentials)");
  }

  const client = new S3Client({
    region: env.STORAGE_REGION,
    ...(env.STORAGE_ENDPOINT ? { endpoint: env.STORAGE_ENDPOINT } : {}),
    ...(env.STORAGE_ACCESS_KEY_ID && env.STORAGE_SECRET_ACCESS_KEY
      ? { credentials: { accessKeyId: env.STORAGE_ACCESS_KEY_ID, secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY } }
      : {}),
    forcePathStyle: env.STORAGE_FORCE_PATH_STYLE,
  });
  const bucket = env.STORAGE_BUCKET;

  return {
    newObjectKey: (ext) => randomObjectKey(ext),

    async getSignedUrl(storageKey, opts) {
      const ttl = opts?.ttlSeconds ?? env.STORAGE_SIGNED_URL_TTL_SECONDS;
      const url = await getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: bucket,
          Key: storageKey,
          ...(opts?.filename ? { ResponseContentDisposition: `attachment; filename="${opts.filename.replace(/["\\]/g, "")}"` } : {}),
        }),
        { expiresIn: ttl },
      );
      return { url, storageKey, expiresAt: Date.now() + ttl * 1000 };
    },

    async getUploadUrl(storageKey, opts) {
      const ttl = opts?.ttlSeconds ?? env.STORAGE_SIGNED_URL_TTL_SECONDS;
      const url = await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: bucket,
          Key: storageKey,
          ...(opts?.contentType ? { ContentType: opts.contentType } : {}),
        }),
        { expiresIn: ttl },
      );
      return { uploadUrl: url, storageKey, expiresAt: Date.now() + ttl * 1000 };
    },

    async exists(storageKey) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: storageKey }));
        return true;
      } catch {
        return false;
      }
    },
  };
}

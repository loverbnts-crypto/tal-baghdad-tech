/**
 * audit/audit.service.ts — explicit audit records.
 *
 * Two complementary mechanisms write to audit_logs:
 *  1. Row-level triggers (0003) capture INSERT/UPDATE/DELETE on sensitive
 *     tables; they read the actor from `SET LOCAL app.actor_user_id` which
 *     this service sets inside its transaction.
 *  2. This service also writes EXPLICIT action records (login, logout,
 *     file.download, order.lookup, denied attempts, ...) so security-relevant
 *     events that don't touch a sensitive table are still logged.
 *
 * audit_logs is append-only at the DB level (0003 triggers + 0004 grants) —
 * neither this service nor any application code can edit history.
 */
import type { Db } from "../common/db.js";

export type AuditResult = "success" | "denied" | "error";

export interface AuditEvent {
  actorUserId: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
  result?: AuditResult;
}

export interface AuditService {
  write(event: AuditEvent): Promise<void>;
}

export function createAuditService(db: Db): AuditService {
  return {
    async write(event: AuditEvent): Promise<void> {
      // A failure to audit must never break the request, but it is logged.
      try {
        await db.txWithActor(event.actorUserId, async (client) => {
          await client.query(
            `INSERT INTO audit_logs
               (actor_user_id, action, resource, resource_id, details, ip, user_agent, result)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              event.actorUserId,
              event.action,
              event.resource,
              event.resourceId ?? null,
              event.details ? JSON.stringify(event.details) : "{}",
              event.ip ?? null,
              event.userAgent ?? null,
              event.result ?? "success",
            ],
          );
        });
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("[audit] failed to write audit record", err instanceof Error ? err.message : err);
      }
    },
  };
}

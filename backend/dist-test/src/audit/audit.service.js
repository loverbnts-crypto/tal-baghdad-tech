export function createAuditService(db) {
    return {
        async write(event) {
            // A failure to audit must never break the request, but it is logged.
            try {
                await db.txWithActor(event.actorUserId, async (client) => {
                    await client.query(`INSERT INTO audit_logs
               (actor_user_id, action, resource, resource_id, details, ip, user_agent, result)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [
                        event.actorUserId,
                        event.action,
                        event.resource,
                        event.resourceId ?? null,
                        event.details ? JSON.stringify(event.details) : "{}",
                        event.ip ?? null,
                        event.userAgent ?? null,
                        event.result ?? "success",
                    ]);
                });
            }
            catch (err) {
                // eslint-disable-next-line no-console
                console.error("[audit] failed to write audit record", err instanceof Error ? err.message : err);
            }
        },
    };
}

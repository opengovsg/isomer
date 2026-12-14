---------------------------------
-- Prisma's schema DSL cannot express this partial expression index.
-- Created CONCURRENTLY instead of via a normal Prisma migration.

CREATE INDEX CONCURRENTLY IF NOT EXISTS "AuditLog_inactivity_permission_delete_idx"
ON "AuditLog" (
  "siteId",
  ("delta" -> 'before' ->> 'id')
)
WHERE "eventType" = 'PermissionDelete'
  AND "metadata"->>'reason' = 'inactivity';

---------------------------------
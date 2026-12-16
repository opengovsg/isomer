import { sql } from "kysely"
import { resetTables } from "tests/integration/helpers/db"
import {
  setupEditorPermissions,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { AuditLogEvent, db, jsonb } from "~/server/modules/database"

const INACTIVITY_PERMISSION_DELETE_INDEX =
  "AuditLog_inactivity_permission_delete_idx"

const planJsonContainsIndex = (plan: unknown, indexName: string): boolean => {
  if (plan === null || plan === undefined) {
    return false
  }
  if (typeof plan === "string") {
    return plan.includes(indexName)
  }
  if (Array.isArray(plan)) {
    return plan.some((entry) => planJsonContainsIndex(entry, indexName))
  }
  if (typeof plan === "object") {
    return Object.entries(plan).some(([key, value]) => {
      if (key === "Index Name" && value === indexName) {
        return true
      }
      return planJsonContainsIndex(value, indexName)
    })
  }
  return false
}

const explainInactivityPermissionDeleteExists = async ({
  permissionId,
  siteId,
  userId,
}: {
  permissionId: string
  siteId: number
  userId: string
}) => {
  const { rows } = await sql<{ "QUERY PLAN": unknown }>`
    EXPLAIN (FORMAT JSON)
    SELECT 1
    FROM "AuditLog"
    WHERE "siteId" = ${siteId}
      AND "eventType" = ${AuditLogEvent.PermissionDelete}
      AND "metadata"->>'reason' = 'inactivity'
      AND "delta" -> 'before' ->> 'id' = ${permissionId}
      AND "delta" -> 'before' ->> 'userId' = ${userId}
  `.execute(db)

  const queryPlan = rows[0]?.["QUERY PLAN"]
  if (queryPlan === undefined) {
    throw new Error("EXPLAIN (FORMAT JSON) returned no plan")
  }

  return queryPlan
}

describe("listExpired AuditLog partial index", () => {
  it("should exist after migrations", async () => {
    // Act
    const { rows } = await sql<{ indexname: string }>`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname = ${INACTIVITY_PERMISSION_DELETE_INDEX}
    `.execute(db)

    // Assert
    expect(rows).toEqual([{ indexname: INACTIVITY_PERMISSION_DELETE_INDEX }])
  })

  it("should plan inactivity permission-delete EXISTS with the partial index", async () => {
    // Arrange
    await resetTables("AuditLog", "Site", "ResourcePermission", "User")

    const user = await setupUser({ email: "expired-index@agency.gov.sg" })
    const { site } = await setupSite()
    const removed = await setupEditorPermissions({
      userId: user.id,
      siteId: site.id,
      isDeleted: true,
    })
    const permissionId = String(removed.id)

    await db
      .insertInto("AuditLog")
      .values({
        eventType: AuditLogEvent.PermissionDelete,
        userId: user.id,
        siteId: site.id,
        delta: jsonb({
          before: { id: permissionId, userId: user.id },
          after: { id: permissionId, userId: user.id },
        }) as never,
        metadata: jsonb({ reason: "inactivity" }),
      })
      .execute()

    // Noise so a regression to heap scans is visible on a non-trivial table.
    await sql`
      INSERT INTO "AuditLog" ("userId", "siteId", "eventType", metadata, delta)
      SELECT
        ${user.id},
        NULL,
        ${AuditLogEvent.Login}::"AuditLogEvent",
        '{}'::jsonb,
        '{}'::jsonb
      FROM generate_series(1, 20000) AS g
    `.execute(db)

    await sql`ANALYZE "AuditLog"`.execute(db)

    // Act
    const plan = await explainInactivityPermissionDeleteExists({
      permissionId,
      siteId: site.id,
      userId: user.id,
    })

    // Assert
    expect(
      planJsonContainsIndex(plan, INACTIVITY_PERMISSION_DELETE_INDEX),
    ).toBe(true)
  })
})

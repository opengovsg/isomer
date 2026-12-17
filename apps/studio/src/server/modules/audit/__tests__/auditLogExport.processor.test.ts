import { randomUUID } from "crypto"
import { resetTables } from "tests/integration/helpers/db"
import {
  setupAdminPermissions,
  setupIsomerAdmin,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { beforeEach, describe, expect, it, vi } from "vitest"

interface ReadyEmailArg {
  recipientEmail: string
  siteName: string
  month: string
  link: { label: "access" | "audit"; url: string }
}

interface FailedEmailArg {
  recipientEmail: string
  siteName: string
  month: string
}

interface BatchReadyEmailArg {
  recipientEmail: string
  month: string
  reportLabel: "access" | "audit"
  links: { siteName: string; url: string; sizeInBytes: number | null }[]
  failedSiteNames: string[]
}

const {
  mockUploadAuditLogExport,
  mockGetStudioAssetsBucketName,
  mockGetFileSize,
  mockSendAuditLogExportReadyEmail,
  mockSendAuditLogExportFailedEmail,
  mockSendAuditLogExportBatchReadyEmail,
} = vi.hoisted(() => ({
  mockUploadAuditLogExport:
    vi.fn<(args: { key: string; body: unknown }) => Promise<void>>(),
  mockGetStudioAssetsBucketName: vi.fn<() => string>(),
  // HeadObject-backed existence probe used by the Complete-Artifact reuse
  // fork: a byte size means the object exists, null means it is gone.
  mockGetFileSize: vi.fn<() => Promise<number | null>>(),
  mockSendAuditLogExportReadyEmail:
    vi.fn<(data: ReadyEmailArg) => Promise<void>>(),
  mockSendAuditLogExportFailedEmail:
    vi.fn<(data: FailedEmailArg) => Promise<void>>(),
  mockSendAuditLogExportBatchReadyEmail:
    vi.fn<(data: BatchReadyEmailArg) => Promise<void>>(),
}))

// `~/lib/s3` (mocked below) is the only thing in this service's import chain
// that requires `S3_STUDIO_ASSETS_BUCKET_NAME`, and `~/lib/logger` only
// reads NODE_ENV / NEXT_PUBLIC_APP_ENV. The DB still needs the real connection
// string, which dotenv-cli has already loaded into `process.env` from
// `.env.test`. We bypass the validated env schema (which would reject the
// missing audit-bucket var) and read what we need straight from `process.env`.
vi.mock("~/env.mjs", () => ({
  env: {
    // oxlint-disable-next-line node/no-process-env
    NODE_ENV: process.env.NODE_ENV ?? "test",
    // oxlint-disable-next-line node/no-process-env
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV ?? "test",
    // oxlint-disable-next-line node/no-process-env
    DATABASE_URL: process.env.DATABASE_URL,
    S3_STUDIO_ASSETS_BUCKET_NAME: "test-audit-bucket",
    // The emailed download link is `${NEXT_PUBLIC_APP_URL}/api/...` and the
    // Download Token is sealed with SESSION_SECRET — both are read via the
    // fulfilment path now, so the mocked env must supply them.
    NEXT_PUBLIC_APP_URL: "https://studio.test.gov.sg",
    SESSION_SECRET: "test-session-secret-at-least-32-chars-long",
  },
}))

// Mock only the external boundaries (S3 + mail). The DB is NOT mocked — the
// request rows, sites, users and permissions are seeded into a real Postgres.
// Fulfilment no longer presigns at export time (it emails a sealed Download
// Token instead — ADR 0006), so generateSignedGetUrl is no longer part of
// this path and is not mocked here.
vi.mock("~/lib/s3", () => ({
  uploadAuditLogExport: mockUploadAuditLogExport,
  getStudioAssetsBucketName: mockGetStudioAssetsBucketName,
  getFileSize: mockGetFileSize,
}))

vi.mock("~/features/mail/service", () => ({
  sendAuditLogExportReadyEmail: mockSendAuditLogExportReadyEmail,
  sendAuditLogExportFailedEmail: mockSendAuditLogExportFailedEmail,
  sendAuditLogExportBatchReadyEmail: mockSendAuditLogExportBatchReadyEmail,
}))

import { getCurrentSingaporeMonth } from "~/schemas/audit"

import { db } from "../../database"
import { getMonthDateRange } from "../auditLogExport.query"
import { processPendingAuditLogExports } from "../auditLogExport.service"

// A fixed past month, so the stored range is the full calendar month (the
// current-month clamp is a no-op) and the expected S3 slug is deterministic.
const MONTH = "2024-03"
const AUDIT_LOG_DATE_RANGE = getMonthDateRange(MONTH, new Date()) // [2024-03-01,2024-04-01)

// Each row produces exactly one report.
type ReportType = "Access" | "Activity"

const seedRequest = async ({
  siteId,
  userId,
  reportType,
  status = "Pending",
  attempts = 0,
  updatedAt,
  auditLogDateRange = AUDIT_LOG_DATE_RANGE,
  objectKey,
  completedAt,
  batchId,
}: {
  siteId: number
  userId: string
  reportType: ReportType
  status?: "Pending" | "Processing" | "Done" | "Failed"
  attempts?: number
  // Override the DB-managed `updatedAt` — used to simulate a stale (or fresh)
  // `Processing` claim relative to the lease window.
  updatedAt?: Date
  auditLogDateRange?: string
  // Used to seed pre-existing Done/Failed rows directly for the reuse tests.
  objectKey?: string
  completedAt?: Date
  // Correlates this row with sibling rows into one "allSites"-style batch —
  // see the batching describe block below. The parent AuditLogExportBatch row
  // is created on demand (siblings share one id, hence ON CONFLICT DO NOTHING).
  batchId?: string
}) => {
  if (batchId) {
    await db
      .insertInto("AuditLogExportBatch")
      .values({ id: batchId })
      .onConflict((oc) => oc.column("id").doNothing())
      .execute()
  }
  return db
    .insertInto("AuditLogExportRequest")
    .values({
      siteId,
      userId,
      auditLogDateRange,
      reportType,
      status,
      attempts,
      ...(updatedAt ? { updatedAt } : {}),
      ...(objectKey ? { objectKey } : {}),
      ...(completedAt ? { completedAt } : {}),
      ...(batchId ? { batchId } : {}),
    })
    .returningAll()
    .executeTakeFirstOrThrow()
}

// Fetch the batch row holding the shared per-batch email state.
const getBatch = async (id: string) => {
  return db
    .selectFrom("AuditLogExportBatch")
    .where("id", "=", id)
    .selectAll()
    .executeTakeFirstOrThrow()
}

const getRequest = async (id: string) => {
  return db
    .selectFrom("AuditLogExportRequest")
    .where("id", "=", id)
    .selectAll()
    .executeTakeFirstOrThrow()
}

describe("auditLogExport processor", () => {
  beforeEach(async () => {
    await resetTables(
      "AuditLogExportRequest",
      "AuditLogExportBatch",
      "IsomerAdmin",
      "ResourcePermission",
      "User",
      "Site",
      "AuditLog",
    )
    vi.clearAllMocks()
    mockGetStudioAssetsBucketName.mockReturnValue("test-audit-bucket")
    // The real upload consumes the streamed CSV body; the mock must drain it
    // too so the underlying Postgres cursor is fully read and its connection
    // released. Otherwise an unconsumed stream would leave the cursor dangling
    // across tests and could exhaust the pool.
    mockUploadAuditLogExport.mockImplementation(async ({ body }) => {
      if (typeof body !== "string" && Symbol.asyncIterator in Object(body)) {
        for await (const _chunk of body as AsyncIterable<unknown>) {
          // drain
        }
      }
    })
    // By default every candidate artifact still exists in S3.
    mockGetFileSize.mockResolvedValue(1024)
    mockSendAuditLogExportReadyEmail.mockResolvedValue(undefined)
    mockSendAuditLogExportFailedEmail.mockResolvedValue(undefined)
    mockSendAuditLogExportBatchReadyEmail.mockResolvedValue(undefined)
  })

  it("processes an Access request: one upload with an inclusive-end key, one link, status Done", async () => {
    // Arrange
    const { site } = await setupSite()
    const admin = await setupUser({ email: "admin@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })
    // A couple of permission rows so the access report is non-empty.
    const memberA = await setupUser({ email: "alice@vendor.com.sg" })
    const memberB = await setupUser({ email: "bob@vendor.com.sg" })
    await setupAdminPermissions({ userId: memberA.id, siteId: site.id })
    await setupAdminPermissions({ userId: memberB.id, siteId: site.id })

    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
    })

    // Act
    await processPendingAuditLogExports()

    // Assert: the S3 key is prefixed with the site name and renders the
    // half-open range [2024-03-01,2024-04-01) with an inclusive end —
    // `<site name>-access-2024-03-01-to-2024-03-31`.
    const expectedKey = `audit-log-exports/${site.id}/${request.id}/${site.name}-access-2024-03-01-to-2024-03-31.csv`
    expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)
    expect(mockUploadAuditLogExport.mock.calls[0]![0].key).toBe(expectedKey)

    expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledTimes(1)
    const emailArg = mockSendAuditLogExportReadyEmail.mock.calls[0]![0]
    // The emailed link points at the Studio redemption endpoint carrying a
    // sealed Download Token (ADR 0006), NOT a presigned S3 URL. This pins the
    // actual bug: no signing-credential-lifetime-capped amazonaws.com URL is
    // emailed anymore.
    expect(emailArg.link.label).toBe("access")
    expect(emailArg.link.url).toContain(
      "https://studio.test.gov.sg/api/audit-log-exports/download?token=",
    )
    expect(emailArg.link.url).not.toContain("amazonaws.com")
    expect(emailArg.recipientEmail).toBe("admin@vendor.com.sg")
    // Access reports always show the day boundary (not just "March 2024"),
    // since two same-month Access requests can otherwise be indistinguishable.
    expect(emailArg.month).toBe("1–31 March 2024")
    expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()

    const updated = await getRequest(request.id)
    expect(updated.status).toBe("Done")
    expect(updated.objectKey).toBe(expectedKey)
    // The generate path stamps completedAt too — it is what later identical
    // requests compare against the range end to qualify this row for reuse.
    // Its value is captured BEFORE the report query, not at delivery.
    expect(updated.completedAt).not.toBeNull()
  })

  it("processes an Isomer Admin request without a site permission", async () => {
    // Arrange
    const { site } = await setupSite()
    const admin = await setupUser({ email: "isomer-admin@open.gov.sg" })
    await setupIsomerAdmin({ userId: admin.id })
    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
    })

    // Act
    await processPendingAuditLogExports()

    // Assert
    expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)
    expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledWith(
      expect.objectContaining({ recipientEmail: admin.email }),
    )
    expect((await getRequest(request.id)).status).toBe("Done")
  })

  it("marks the row Done BEFORE sending the ready email, so the emailed token is already live", async () => {
    // Arrange
    const { site } = await setupSite()
    const admin = await setupUser({ email: "ordering@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })
    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
    })

    // Capture the row's state at the exact moment the email goes out: if the
    // send ever moves back ahead of the Done UPDATE, a recipient clicking
    // immediately hits the download route's status guard and sees "expired".
    let statusAtSendTime: string | null = null
    let completedAtSendTime: Date | null = null
    mockSendAuditLogExportReadyEmail.mockImplementation(async () => {
      const row = await getRequest(request.id)
      statusAtSendTime = row.status
      completedAtSendTime = row.completedAt
    })

    // Act
    await processPendingAuditLogExports()

    // Assert
    expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledTimes(1)
    expect(statusAtSendTime).toBe("Done")
    expect(completedAtSendTime).not.toBeNull()
  })

  it("re-queues a row whose ready email failed, even though it was already marked Done", async () => {
    // Arrange
    const { site } = await setupSite()
    const admin = await setupUser({ email: "sesdown@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })
    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
    })
    mockSendAuditLogExportReadyEmail.mockRejectedValue(new Error("ses down"))

    // Act
    await processPendingAuditLogExports()

    // Assert: the Done UPDATE ran first, but the catch re-queues so a later
    // sweep retries the send; that retry re-marks the row Done, which makes
    // the same requestId's token live again. No failure email on attempt 1.
    const updated = await getRequest(request.id)
    expect(updated.status).toBe("Pending")
    expect(updated.attempts).toBe(1)
    expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()
  })

  it("processes two independent pending rows in one sweep: two uploads, two single-link emails, both Done", async () => {
    // Arrange: an Access row and an Activity row for the same site, each
    // fulfilled as its own job with its own email — no cross-job coordination.
    const { site } = await setupSite()
    const admin = await setupUser({ email: "admin2@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })

    const accessRequest = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
    })
    const activityRequest = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Activity",
    })

    // Act
    await processPendingAuditLogExports()

    // Assert: two uploads and two independent ready emails, each with exactly
    // one link (no cross-job coordination).
    expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(2)
    expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledTimes(2)
    const labels = mockSendAuditLogExportReadyEmail.mock.calls
      .map(([arg]) => arg.link.label)
      .sort()
    expect(labels).toEqual(["access", "audit"])

    const updatedAccess = await getRequest(accessRequest.id)
    expect(updatedAccess.status).toBe("Done")
    expect(updatedAccess.objectKey).toBe(
      `audit-log-exports/${site.id}/${accessRequest.id}/${site.name}-access-2024-03-01-to-2024-03-31.csv`,
    )

    const updatedActivity = await getRequest(activityRequest.id)
    expect(updatedActivity.status).toBe("Done")
    expect(updatedActivity.objectKey).toBe(
      `audit-log-exports/${site.id}/${activityRequest.id}/${site.name}-activity-2024-03-01-to-2024-03-31.csv`,
    )
  })

  it("uploads a header-only CSV and sends the ready email when there are no results", async () => {
    // Arrange: the admin's permission is granted (MOCK_STORY_DATE) after
    // AUDIT_LOG_DATE_RANGE's end, so the access report for that older range
    // is empty — while the permission stays active (not deleted), so the
    // admin is still found as a valid recipient for the ready email.
    const { site } = await setupSite()
    const admin = await setupUser({ email: "admin3@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })

    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
    })

    // Act
    await processPendingAuditLogExports()

    // Assert
    expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)
    expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledTimes(1)

    const updated = await getRequest(request.id)
    expect(updated.status).toBe("Done")
  })

  it("retries on failure and only fails (with email) after the third attempt", async () => {
    // Arrange
    const { site } = await setupSite()
    const admin = await setupUser({ email: "admin4@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })
    mockUploadAuditLogExport.mockRejectedValue(new Error("s3 down"))

    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
    })

    // Act: first sweep → attempt 1, re-queued, no failed email.
    await processPendingAuditLogExports()

    // Assert
    let updated = await getRequest(request.id)
    expect(updated.attempts).toBe(1)
    expect(updated.status).toBe("Pending")
    expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()

    // Act: second sweep → attempt 2, still re-queued.
    await processPendingAuditLogExports()
    updated = await getRequest(request.id)
    expect(updated.attempts).toBe(2)
    expect(updated.status).toBe("Pending")
    expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()

    // Act: third sweep → attempt 3, Failed + failed email sent.
    await processPendingAuditLogExports()
    updated = await getRequest(request.id)
    expect(updated.attempts).toBe(3)
    expect(updated.status).toBe("Failed")
    expect(mockSendAuditLogExportFailedEmail).toHaveBeenCalledTimes(1)
    const failedArg = mockSendAuditLogExportFailedEmail.mock.calls[0]![0]
    expect(failedArg.recipientEmail).toBe("admin4@vendor.com.sg")
    // The failure email's month label derives from the daterange, with the
    // day boundary included for Access reports.
    expect(failedArg.month).toBe("1–31 March 2024")

    // The ready email must never have been sent.
    expect(mockSendAuditLogExportReadyEmail).not.toHaveBeenCalled()
  })

  it("does not reprocess a request that is not Pending", async () => {
    // Arrange
    const { site } = await setupSite()
    const admin = await setupUser({ email: "admin5@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })

    const doneRequest = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
      status: "Done",
    })

    // Act
    await processPendingAuditLogExports()

    // Assert: a Done row is never claimed, so no S3/mail work happens for it.
    expect(mockUploadAuditLogExport).not.toHaveBeenCalled()
    expect(mockSendAuditLogExportReadyEmail).not.toHaveBeenCalled()

    const updated = await getRequest(doneRequest.id)
    expect(updated.status).toBe("Done")
  })

  it("re-claims and processes a stale Processing row (abandoned claim) to Done", async () => {
    // Arrange: a row stuck in Processing with an `updatedAt` well past the
    // 15-minute lease — simulating a worker that died after claiming it but
    // before the ready email / mark-Done. A later sweep must recover it.
    const { site } = await setupSite()
    const admin = await setupUser({ email: "stale@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })

    const staleUpdatedAt = new Date(Date.now() - 30 * 60 * 1000) // 30 min ago
    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
      status: "Processing",
      updatedAt: staleUpdatedAt,
    })

    // Act
    await processPendingAuditLogExports()

    // Assert: the stale row was re-claimed, processed, and finished.
    expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)
    expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledTimes(1)
    expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()

    const updated = await getRequest(request.id)
    expect(updated.status).toBe("Done")
    expect(updated.objectKey).not.toBeNull()
    // Re-claiming a stale row counts as a fresh attempt.
    expect(updated.attempts).toBe(1)
  })

  it("charges a stale re-claim that fails exactly one attempt, not two", async () => {
    // Arrange: a stale Processing row that has already burned one attempt.
    // The re-claim charges attempt 2 at claim time; when processing then
    // fails, the catch must NOT add another increment — the row still has a
    // retry left, so it is re-queued rather than Failed. (Regression: the
    // catch used to add 1 to the post-claim value, jumping 1 → 3 and
    // skipping the middle retry entirely.)
    const { site } = await setupSite()
    const admin = await setupUser({ email: "stalefail@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })
    mockUploadAuditLogExport.mockRejectedValue(new Error("s3 down"))

    const staleUpdatedAt = new Date(Date.now() - 30 * 60 * 1000) // 30 min ago
    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
      status: "Processing",
      attempts: 1,
      updatedAt: staleUpdatedAt,
    })

    // Act
    await processPendingAuditLogExports()

    // Assert: one attempt charged (1 → 2), re-queued with a retry remaining.
    const updated = await getRequest(request.id)
    expect(updated.attempts).toBe(2)
    expect(updated.status).toBe("Pending")
    expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()
  })

  it("does not touch a fresh Processing row within the lease window", async () => {
    // Arrange: a row currently Processing whose `updatedAt` is recent (a live
    // worker is presumably still on it). A concurrent sweep must leave it alone.
    const { site } = await setupSite()
    const admin = await setupUser({ email: "fresh@vendor.com.sg" })
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })

    const freshUpdatedAt = new Date(Date.now() - 60 * 1000) // 1 min ago
    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Access",
      status: "Processing",
      updatedAt: freshUpdatedAt,
    })

    // Act
    await processPendingAuditLogExports()

    // Assert: no work happened and the row is untouched.
    expect(mockUploadAuditLogExport).not.toHaveBeenCalled()
    expect(mockSendAuditLogExportReadyEmail).not.toHaveBeenCalled()
    expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()

    const updated = await getRequest(request.id)
    expect(updated.status).toBe("Processing")
    expect(updated.attempts).toBe(0)
    // `updatedAt` must not have moved (not re-claimed).
    expect(updated.updatedAt.getTime()).toBe(freshUpdatedAt.getTime())
  })

  it("bounds an oversized (and slash-containing) site name in the S3 key", async () => {
    // Site names are free text; a very long one would otherwise push the S3
    // key past its 1024-byte limit and fail an otherwise-valid export. The key
    // keeps at most the first 100 chars of the (slash-sanitised) name; the
    // requestId in the prefix keeps the key unique regardless of truncation.
    // Arrange
    const admin = await setupUser({ email: "long-name@vendor.com.sg" })
    const { site } = await setupSite()
    await setupAdminPermissions({ userId: admin.id, siteId: site.id })

    // A "/" early in the name (sanitised to "-") plus enough trailing chars to
    // exceed the 100-char cap.
    const longName = "a/b" + "z".repeat(300)
    await db
      .updateTable("Site")
      .set({ name: longName })
      .where("id", "=", site.id)
      .execute()

    const request = await seedRequest({
      siteId: site.id,
      userId: admin.id,
      reportType: "Activity",
    })

    await processPendingAuditLogExports()

    // Act
    const row = await getRequest(request.id)

    // Assert
    expect(row.status).toBe("Done")

    // Arrange / Act
    const expectedSlug = longName.replace(/[/\\]/g, "-").slice(0, 100)

    // Assert
    expect(row.objectKey).toBe(
      `audit-log-exports/${site.id}/${request.id}/${expectedSlug}-activity-2024-03-01-to-2024-03-31.csv`,
    )
    // The bounded slug is exactly the cap length and carries no path separators.
    expect(expectedSlug).toHaveLength(100)
    expect(row.objectKey).not.toContain("/b")
  })

  // Complete-Artifact reuse (ADR docs/adr/0005): an identical (site, range,
  // report type) request is fulfilled by re-delivering an existing Done row's
  // artifact — with a fresh signed URL and email — instead of regenerating,
  // provided that artifact's data was frozen (completedAt, captured pre-query
  // on the generate path) AFTER the range fully elapsed and the S3 object
  // still exists.
  describe("Complete-Artifact reuse", () => {
    it("reuses the Done artifact of an identical past-range request from ANOTHER user (per-site reuse, no second upload)", async () => {
      // Arrange: first admin's request is processed to Done normally.
      const { site } = await setupSite()
      const firstAdmin = await setupUser({ email: "first@vendor.com.sg" })
      await setupAdminPermissions({ userId: firstAdmin.id, siteId: site.id })
      const first = await seedRequest({
        siteId: site.id,
        userId: firstAdmin.id,
        reportType: "Access",
      })
      await processPendingAuditLogExports()
      expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)

      // A SECOND admin asks for the same (site, range, type): the artifact is
      // a function of (site, range, type) only, so their request qualifies.
      const secondAdmin = await setupUser({ email: "second@vendor.com.sg" })
      await setupAdminPermissions({ userId: secondAdmin.id, siteId: site.id })
      const second = await seedRequest({
        siteId: site.id,
        userId: secondAdmin.id,
        reportType: "Access",
      })

      // Act
      await processPendingAuditLogExports()

      // Assert: ONE upload across both requests — the second run reused the
      // first artifact's key and only re-signed + re-emailed it.
      expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)
      const updatedFirst = await getRequest(first.id)
      const updatedSecond = await getRequest(second.id)
      expect(updatedSecond.status).toBe("Done")
      expect(updatedSecond.objectKey).toBe(updatedFirst.objectKey)
      expect(updatedSecond.completedAt).not.toBeNull()
      expect(updatedSecond.errorMessage).toBeNull()

      // A fresh ready email went to the SECOND requester.
      expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledTimes(2)
      const secondEmail = mockSendAuditLogExportReadyEmail.mock.calls[1]![0]
      expect(secondEmail.recipientEmail).toBe("second@vendor.com.sg")
      // Reuse still emails a Download Token link (against the reused row's own
      // token), never a presigned S3 URL.
      expect(secondEmail.link.label).toBe("access")
      expect(secondEmail.link.url).toContain(
        "https://studio.test.gov.sg/api/audit-log-exports/download?token=",
      )
      expect(secondEmail.link.url).not.toContain("amazonaws.com")
      expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()
    })

    it("does NOT reuse an in-progress-month snapshot (completedAt before the range end)", async () => {
      // Arrange: a CURRENT-month request stores a clamped range whose end
      // instant is still in the future, so its Done row is a point-in-time
      // snapshot (completedAt < rangeEnd) — never a Complete Artifact.
      const currentMonthRange = getMonthDateRange(
        getCurrentSingaporeMonth(),
        new Date(),
      )
      const { site } = await setupSite()
      const admin = await setupUser({ email: "snapshot@vendor.com.sg" })
      await setupAdminPermissions({ userId: admin.id, siteId: site.id })

      const first = await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
        auditLogDateRange: currentMonthRange,
      })
      await processPendingAuditLogExports()
      expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)

      const second = await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
        auditLogDateRange: currentMonthRange,
      })

      // Act
      await processPendingAuditLogExports()

      // Assert: the snapshot was regenerated, not reused — a second upload
      // under the second request's own key.
      expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(2)
      const updatedFirst = await getRequest(first.id)
      const updatedSecond = await getRequest(second.id)
      expect(updatedSecond.status).toBe("Done")
      expect(updatedSecond.objectKey).not.toBe(updatedFirst.objectKey)
      expect(updatedSecond.objectKey).toContain(`/${second.id}/`)
    })

    it("stamps completedAt with the pre-query instant, not delivery time (query and finish can straddle the range end)", async () => {
      // Arrange: the midnight race. A current-month job that queries before
      // SGT midnight is missing the tail of the month; if completedAt were
      // stamped when the job FINISHES (after upload/email/retries cross the
      // boundary), the row would satisfy `completedAt >= rangeEnd` and
      // masquerade as a Complete Artifact forever. The fix stamps completedAt
      // with an instant captured BEFORE the report query — prove it by making
      // delivery measurably slower than the query and checking the stamp.
      const { site } = await setupSite()
      const admin = await setupUser({ email: "straddle@vendor.com.sg" })
      await setupAdminPermissions({ userId: admin.id, siteId: site.id })
      const request = await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
      })

      let uploadStartedAt: Date | undefined
      mockUploadAuditLogExport.mockImplementationOnce(async () => {
        uploadStartedAt = new Date()
        // Real delay so delivery time is measurably after the query instant.
        await new Promise((resolve) => setTimeout(resolve, 25))
      })

      // Act
      await processPendingAuditLogExports()

      // Assert: completedAt is at or before the moment upload began (the
      // pre-query freeze instant), and strictly before the post-delivery
      // updatedAt stamp — never the delivery-time clock.
      const updated = await getRequest(request.id)
      expect(updated.status).toBe("Done")
      expect(updated.completedAt).not.toBeNull()
      expect(uploadStartedAt).toBeDefined()
      expect(updated.completedAt!.getTime()).toBeLessThanOrEqual(
        uploadStartedAt!.getTime(),
      )
      expect(updated.completedAt!.getTime()).toBeLessThan(
        updated.updatedAt.getTime(),
      )
    })

    it("does NOT reuse a Failed row even if it carries an objectKey and a qualifying completedAt", async () => {
      // Arrange: a Failed row that (pathologically) has both an objectKey and
      // a completedAt after the range end — status must still disqualify it.
      const { site } = await setupSite()
      const admin = await setupUser({ email: "failed@vendor.com.sg" })
      await setupAdminPermissions({ userId: admin.id, siteId: site.id })

      const failedKey = `audit-log-exports/${site.id}/999/access-2024-03-01-to-2024-03-31.csv`
      await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
        status: "Failed",
        objectKey: failedKey,
        completedAt: new Date(),
      })

      const request = await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
      })

      // Act
      await processPendingAuditLogExports()

      // Assert: generated fresh under this request's own key.
      expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)
      const updated = await getRequest(request.id)
      expect(updated.status).toBe("Done")
      expect(updated.objectKey).toContain(`/${request.id}/`)
      expect(updated.objectKey).not.toBe(failedKey)
    })

    it("falls back to generation when the reusable artifact's S3 object is gone", async () => {
      // Arrange: a qualifying Done row exists, but the HeadObject probe says
      // the object has vanished (e.g. a lifecycle policy deleted it).
      const { site } = await setupSite()
      const admin = await setupUser({ email: "vanished@vendor.com.sg" })
      await setupAdminPermissions({ userId: admin.id, siteId: site.id })

      const goneKey = `audit-log-exports/${site.id}/998/access-2024-03-01-to-2024-03-31.csv`
      await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
        status: "Done",
        objectKey: goneKey,
        completedAt: new Date(),
      })
      mockGetFileSize.mockResolvedValue(null)

      const request = await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
      })

      // Act
      await processPendingAuditLogExports()

      // Assert: the existence check ran against the candidate, found nothing,
      // and the report was regenerated + uploaded under a fresh key.
      expect(mockGetFileSize).toHaveBeenCalledWith({
        Bucket: "test-audit-bucket",
        Key: goneKey,
      })
      expect(mockUploadAuditLogExport).toHaveBeenCalledTimes(1)
      const updated = await getRequest(request.id)
      expect(updated.status).toBe("Done")
      expect(updated.objectKey).toContain(`/${request.id}/`)
      expect(updated.objectKey).not.toBe(goneKey)
      expect(mockSendAuditLogExportReadyEmail).toHaveBeenCalledTimes(1)
    })

    it("re-queues (Pending) without regenerating when the existence probe hits a transient S3 error", async () => {
      // Arrange: a qualifying Done row exists, but the HeadObject probe fails
      // with a transient (non-404) error — getFileSize rethrows it rather than
      // reporting the object as gone, so the attempt must fail-and-requeue, NOT
      // regenerate. A blip must never be mistaken for a vanished artifact.
      const { site } = await setupSite()
      const admin = await setupUser({ email: "throttled@vendor.com.sg" })
      await setupAdminPermissions({ userId: admin.id, siteId: site.id })

      const reusableKey = `audit-log-exports/${site.id}/997/access-2024-03-01-to-2024-03-31.csv`
      await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
        status: "Done",
        objectKey: reusableKey,
        completedAt: new Date(),
      })
      const transientError = Object.assign(new Error("SlowDown"), {
        name: "SlowDown",
        $metadata: { httpStatusCode: 503 },
      })
      mockGetFileSize.mockRejectedValue(transientError)

      const request = await seedRequest({
        siteId: site.id,
        userId: admin.id,
        reportType: "Access",
      })

      // Act
      await processPendingAuditLogExports()

      // Assert: the probe ran, but the transient failure short-circuited the
      // attempt — no regeneration, no upload, no email — and the row is left
      // Pending for the next sweep.
      expect(mockGetFileSize).toHaveBeenCalledWith({
        Bucket: "test-audit-bucket",
        Key: reusableKey,
      })
      expect(mockUploadAuditLogExport).not.toHaveBeenCalled()
      expect(mockSendAuditLogExportReadyEmail).not.toHaveBeenCalled()
      const updated = await getRequest(request.id)
      expect(updated.status).toBe("Pending")
      expect(updated.objectKey).toBeNull()
    })
  })

  describe("batching (allSites)", () => {
    it("sends one combined email once every sibling site is Done, skipping both rows' own per-row email", async () => {
      // Arrange: two sites, one shared batchId — as if an "allSites" ask
      // resolved to both sites for this admin.
      const batchId = randomUUID()
      const admin = await setupUser({ email: "batch-admin@vendor.com.sg" })
      const { site: siteA } = await setupSite()
      const { site: siteB } = await setupSite()
      await setupAdminPermissions({ userId: admin.id, siteId: siteA.id })
      await setupAdminPermissions({ userId: admin.id, siteId: siteB.id })

      await seedRequest({
        siteId: siteA.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })
      await seedRequest({
        siteId: siteB.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })

      // Act: one sweep claims and processes both sibling rows.
      await processPendingAuditLogExports()

      // Assert: neither row sent its own ready email — the one combined
      // batch email replaces both.
      expect(mockSendAuditLogExportReadyEmail).not.toHaveBeenCalled()
      expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()
      expect(mockSendAuditLogExportBatchReadyEmail).toHaveBeenCalledTimes(1)

      const emailArg = mockSendAuditLogExportBatchReadyEmail.mock.calls[0]![0]
      expect(emailArg.recipientEmail).toBe("batch-admin@vendor.com.sg")
      expect(emailArg.reportLabel).toBe("access")
      expect(emailArg.failedSiteNames).toEqual([])
      expect(emailArg.links).toHaveLength(2)
      // Sites must come back sorted alphabetically by name (not DB query
      // order), so a batch of many sites is scannable in the email.
      expect(emailArg.links.map((l) => l.siteName)).toEqual(
        [siteA.name, siteB.name].sort((a, b) => a.localeCompare(b)),
      )
      for (const link of emailArg.links) {
        expect(link.url).toContain(
          "https://studio.test.gov.sg/api/audit-log-exports/download?token=",
        )
      }

      // Both rows are Done, and the batch is stamped as emailed (the durable
      // "already sent" marker on the batch row, not the advisory lock itself).
      const rows = await db
        .selectFrom("AuditLogExportRequest")
        .where("siteId", "in", [siteA.id, siteB.id])
        .selectAll()
        .execute()
      expect(rows).toHaveLength(2)
      expect(rows.every((r) => r.status === "Done")).toBe(true)
      const batch = await getBatch(batchId)
      expect(batch.emailedAt).not.toBeNull()
      expect(batch.emailAttempts).toBe(1)
    })

    it("waits for a failing sibling to exhaust retries before sending, then reports it as failed alongside the successful site's link", async () => {
      // Arrange: site A succeeds on the first sweep; site B's upload always
      // fails, so it only reaches Failed (exhausting MAX_ATTEMPTS = 3) on the
      // third sweep. `.../${siteB.id}/...` uniquely identifies site B's key
      // among the two, so the mock can fail only that one site's uploads.
      const batchId = randomUUID()
      const admin = await setupUser({ email: "partial-batch@vendor.com.sg" })
      const { site: siteA } = await setupSite()
      const { site: siteB } = await setupSite()
      await setupAdminPermissions({ userId: admin.id, siteId: siteA.id })
      await setupAdminPermissions({ userId: admin.id, siteId: siteB.id })

      await seedRequest({
        siteId: siteA.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })
      await seedRequest({
        siteId: siteB.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })

      mockUploadAuditLogExport.mockImplementation(async ({ key, body }) => {
        if (key.includes(`/${siteB.id}/`)) {
          throw new Error("s3 down for site B")
        }
        if (typeof body !== "string" && Symbol.asyncIterator in Object(body)) {
          for await (const _chunk of body as AsyncIterable<unknown>) {
            // drain
          }
        }
      })

      // Act: sweep 1 — site A goes Done, site B's attempt 1 fails & re-queues.
      await processPendingAuditLogExports()
      expect(mockSendAuditLogExportBatchReadyEmail).not.toHaveBeenCalled()

      // Act: sweeps 2 and 3 — site B exhausts its retries and goes Failed.
      await processPendingAuditLogExports()
      expect(mockSendAuditLogExportBatchReadyEmail).not.toHaveBeenCalled()
      await processPendingAuditLogExports()

      // Assert: the batch only completes once site B is terminal too — sent
      // exactly once, with site A's link and site B named as failed. Neither
      // site ever got its own per-row email.
      expect(mockSendAuditLogExportReadyEmail).not.toHaveBeenCalled()
      expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()
      expect(mockSendAuditLogExportBatchReadyEmail).toHaveBeenCalledTimes(1)

      const emailArg = mockSendAuditLogExportBatchReadyEmail.mock.calls[0]![0]
      expect(emailArg.links).toHaveLength(1)
      expect(emailArg.links[0]?.siteName).toBe(siteA.name)
      expect(emailArg.failedSiteNames).toEqual([siteB.name])
    })

    it("retries the combined email on a later sweep when the send fails, without reverting the already-Done rows", async () => {
      // A transient batch-email failure must NOT permanently suppress the only
      // combined email, and must NOT corrupt the sibling rows' export state:
      // they are already Done before the (cross-row) email is attempted.
      // Arrange
      const batchId = randomUUID()
      const admin = await setupUser({ email: "retry-batch@vendor.com.sg" })
      const { site: siteA } = await setupSite()
      const { site: siteB } = await setupSite()
      await setupAdminPermissions({ userId: admin.id, siteId: siteA.id })
      await setupAdminPermissions({ userId: admin.id, siteId: siteB.id })

      await seedRequest({
        siteId: siteA.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })
      await seedRequest({
        siteId: siteB.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })

      // First send throws; subsequent sends succeed.
      mockSendAuditLogExportBatchReadyEmail.mockRejectedValueOnce(
        new Error("smtp down"),
      )

      // Sweep 1: both rows reach Done, the batch email is attempted and fails.
      // Act
      await processPendingAuditLogExports()

      // Assert
      expect(mockSendAuditLogExportBatchReadyEmail).toHaveBeenCalledTimes(1)

      // Arrange
      const siteIds = [siteA.id, siteB.id]

      // Act
      const rowsAfterFailure = await db
        .selectFrom("AuditLogExportRequest")
        .where("siteId", "in", siteIds)
        .selectAll()
        .execute()

      // Rows stay Done (not reverted to Pending/Failed)...
      // Assert
      expect(rowsAfterFailure.every((r) => r.status === "Done")).toBe(true)

      // ...and the batch claim is released (emailedAt back to null) so a later
      // sweep can retry.
      // Arrange / Act
      const batchAfterFailure = await getBatch(batchId)

      // Assert
      expect(batchAfterFailure.emailedAt).toBeNull()
      expect(batchAfterFailure.emailAttempts).toBe(1)

      // Sweep 2: no rows left to process, but the backstop finds the terminal,
      // un-emailed batch and resends successfully.
      // Arrange / Act
      await processPendingAuditLogExports()

      // Assert
      expect(mockSendAuditLogExportBatchReadyEmail).toHaveBeenCalledTimes(2)

      // Arrange / Act
      const rowsAfterRetry = await db
        .selectFrom("AuditLogExportRequest")
        .where("siteId", "in", siteIds)
        .selectAll()
        .execute()

      // Assert
      expect(rowsAfterRetry.every((r) => r.status === "Done")).toBe(true)

      // Arrange / Act
      const batchAfterRetry = await getBatch(batchId)

      // Assert
      expect(batchAfterRetry.emailedAt).not.toBeNull()
      expect(batchAfterRetry.emailAttempts).toBe(2)
      // Neither row ever fell back to its own per-row email.
      expect(mockSendAuditLogExportReadyEmail).not.toHaveBeenCalled()
      expect(mockSendAuditLogExportFailedEmail).not.toHaveBeenCalled()
    })

    it("gives up on the combined email after MAX_ATTEMPTS failures instead of retrying forever", async () => {
      // A permanently-failing send (e.g. a bad recipient) must not be retried
      // indefinitely: after MAX_ATTEMPTS (3) the batch is given up and no later
      // sweep re-attempts it.
      // Arrange
      const batchId = randomUUID()
      const admin = await setupUser({ email: "giveup-batch@vendor.com.sg" })
      const { site: siteA } = await setupSite()
      const { site: siteB } = await setupSite()
      await setupAdminPermissions({ userId: admin.id, siteId: siteA.id })
      await setupAdminPermissions({ userId: admin.id, siteId: siteB.id })

      await seedRequest({
        siteId: siteA.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })
      await seedRequest({
        siteId: siteB.id,
        userId: admin.id,
        reportType: "Access",
        batchId,
      })

      // Every send attempt fails.
      mockSendAuditLogExportBatchReadyEmail.mockRejectedValue(
        new Error("recipient permanently rejected"),
      )

      // Sweep 1 processes both rows to Done and attempts (and fails) the email;
      // sweeps 2 and 3 re-attempt it. That exhausts MAX_ATTEMPTS.
      await processPendingAuditLogExports()
      await processPendingAuditLogExports()

      // Act
      await processPendingAuditLogExports()

      // Assert
      expect(mockSendAuditLogExportBatchReadyEmail).toHaveBeenCalledTimes(3)

      // A 4th sweep must NOT re-attempt: the batch was given up and stays
      // stamped so it drops out of the ready-to-email backstop.
      // Arrange / Act
      await processPendingAuditLogExports()

      // Assert
      expect(mockSendAuditLogExportBatchReadyEmail).toHaveBeenCalledTimes(3)

      // Arrange / Act
      const rows = await db
        .selectFrom("AuditLogExportRequest")
        .where("siteId", "in", [siteA.id, siteB.id])
        .selectAll()
        .execute()

      // The exports themselves succeeded and stay Done.
      // Assert
      expect(rows.every((r) => r.status === "Done")).toBe(true)

      // The batch is stamped (given up) and charged exactly MAX_ATTEMPTS.
      // Arrange / Act
      const batch = await getBatch(batchId)

      // Assert
      expect(batch.emailedAt).not.toBeNull()
      expect(batch.emailAttempts).toBe(3)
    })
  })
})

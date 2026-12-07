import type { UnwrapTagged } from "type-fest"
import { TRPCError } from "@trpc/server"
import { get } from "lodash-es"
import { createHash } from "node:crypto"
import { AuditLogEvent, ResourceType } from "~prisma/generated/generatedEnums"

import type { AuditActor } from "../audit/audit.service"
import { logResourceEvent } from "../audit/audit.service"
import { db } from "../database"
import { PG_ERROR_CODES } from "../database/constants"
import { bulkValidateUserPermissionsForResources } from "../permissions/permissions.service"
import {
  createResourceWithBlob,
  getBlobOfResource,
  getPageById,
  updateBlobById,
} from "../resource/resource.service"
import { createDefaultPage } from "./page.service"

// Commands shared by the browser tRPC routes and the MCP tools, so both entry
// points get identical permission checks, validation and audit.

// Content hash rather than blob ID or updatedAt: the draft blob ID is stable
// across saves, and updatedAt loses microseconds when read into a JS Date.
export const getPageRevision = (
  content: UnwrapTagged<PrismaJson.BlobJsonContent>,
) => createHash("sha256").update(JSON.stringify(content)).digest("hex")

interface UpdatePageDraftParams {
  actor: AuditActor
  siteId: number
  pageId: number
  content: UnwrapTagged<PrismaJson.BlobJsonContent>
  // Rejects the save if the page changed since this revision was read.
  expectedRevision?: string
  rejectScheduled?: boolean
  // Records the entry point, e.g. which MCP connection made the change.
  auditMetadata?: Record<string, unknown>
}

export const updatePageDraft = async ({
  actor,
  siteId,
  pageId,
  content,
  expectedRevision,
  rejectScheduled = false,
  auditMetadata,
}: UpdatePageDraftParams) => {
  await bulkValidateUserPermissionsForResources({
    siteId,
    action: "update",
    userId: actor.id,
  })

  const resource = await getPageById(db, { resourceId: pageId, siteId })

  if (!resource) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Resource not found" })
  }

  return db.transaction().execute(async (tx) => {
    // Serialises concurrent writers so the revision check and save are atomic.
    const { scheduledAt } = await tx
      .selectFrom("Resource")
      .where("id", "=", String(pageId))
      .where("siteId", "=", siteId)
      .select("scheduledAt")
      .forUpdate()
      .executeTakeFirstOrThrow()

    if (rejectScheduled && scheduledAt) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "This page is scheduled. Cancel the schedule in Studio first.",
      })
    }

    const oldBlob = await getBlobOfResource({
      db: tx,
      resourceId: String(pageId),
    })

    if (
      expectedRevision !== undefined &&
      getPageRevision(oldBlob.content) !== expectedRevision
    ) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "This page has changed since it was read. Read it again.",
      })
    }

    const updatedBlob = await updateBlobById(tx, { pageId, content, siteId })

    await logResourceEvent(tx, {
      siteId,
      by: actor,
      delta: {
        before: { blob: oldBlob, resource },
        after: { blob: updatedBlob, resource },
      },
      eventType: AuditLogEvent.ResourceUpdate,
      metadata: auditMetadata,
    })

    return { ...updatedBlob, revision: getPageRevision(updatedBlob.content) }
  })
}

interface CreatePageParams {
  actor: AuditActor
  siteId: number
  folderId?: number
  title: string
  permalink: string
  layout: Parameters<typeof createDefaultPage>[0]["layout"]
  /** Validated initial content; the layout's default template when omitted. */
  content?: UnwrapTagged<PrismaJson.BlobJsonContent>
  auditMetadata?: Record<string, unknown>
}

export const createPage = async ({
  actor,
  siteId,
  folderId,
  title,
  permalink,
  layout,
  content,
  auditMetadata,
}: CreatePageParams) => {
  await bulkValidateUserPermissionsForResources({
    siteId,
    action: "create",
    userId: actor.id,
    resourceIds: [!!folderId ? String(folderId) : null],
  })

  const newPage = content ?? createDefaultPage({ layout })

  return db
    .transaction()
    .execute(async (tx) => {
      const { resource, blob } = await createResourceWithBlob({
        db: tx,
        title,
        permalink,
        siteId,
        parentId: folderId ? String(folderId) : null,
        blobContent: newPage,
        type: ResourceType.Page,
      })

      await logResourceEvent(tx, {
        siteId,
        by: actor,
        delta: { before: null, after: { blob, resource } },
        eventType: AuditLogEvent.ResourceCreate,
        metadata: auditMetadata,
      })

      return { ...resource, revision: getPageRevision(blob.content) }
    })
    .catch((err) => {
      if (get(err, "code") === PG_ERROR_CODES.uniqueViolation) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A resource with the same permalink already exists",
        })
      }
      if (get(err, "code") === PG_ERROR_CODES.foreignKeyViolation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Site not found" })
      }
      throw err
    })
}

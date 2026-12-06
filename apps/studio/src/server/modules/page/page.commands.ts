import type { UnwrapTagged } from "type-fest"
import { TRPCError } from "@trpc/server"
import { get } from "lodash-es"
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

interface UpdatePageDraftParams {
  actor: AuditActor
  siteId: number
  pageId: number
  content: UnwrapTagged<PrismaJson.BlobJsonContent>
}

export const updatePageDraft = async ({
  actor,
  siteId,
  pageId,
  content,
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
    const oldBlob = await getBlobOfResource({
      db: tx,
      resourceId: String(pageId),
    })
    const updatedBlob = await updateBlobById(tx, { pageId, content, siteId })

    await logResourceEvent(tx, {
      siteId,
      by: actor,
      delta: {
        before: { blob: oldBlob, resource },
        after: { blob: updatedBlob, resource },
      },
      eventType: AuditLogEvent.ResourceUpdate,
    })

    return updatedBlob
  })
}

interface CreatePageParams {
  actor: AuditActor
  siteId: number
  folderId?: number
  title: string
  permalink: string
  layout: Parameters<typeof createDefaultPage>[0]["layout"]
}

export const createPage = async ({
  actor,
  siteId,
  folderId,
  title,
  permalink,
  layout,
}: CreatePageParams) => {
  await bulkValidateUserPermissionsForResources({
    siteId,
    action: "create",
    userId: actor.id,
    resourceIds: [!!folderId ? String(folderId) : null],
  })

  const newPage = createDefaultPage({ layout })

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
      })

      return resource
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

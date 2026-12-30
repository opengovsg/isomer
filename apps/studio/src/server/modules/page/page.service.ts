import type { UnwrapTagged } from "type-fest"
import type { NEW_PAGE_LAYOUT_VALUES } from "~/schemas/page"
import {
  DEFAULT_CHILDREN_PAGES_BLOCK,
  ISOMER_USABLE_PAGE_LAYOUTS,
} from "@opengovsg/isomer-components"
import { TRPCError } from "@trpc/server"
import { format, isBefore } from "date-fns"
import { get } from "lodash-es"
import { createHash } from "node:crypto"
import {
  AuditLogEvent,
  ResourceType,
  ScheduledAction,
} from "~prisma/generated/generatedEnums"

import type { AuditActor } from "../audit/audit.service"
import type { Resource } from "../database"
import { logResourceEvent } from "../audit/audit.service"
import { db } from "../database"
import { PG_ERROR_CODES } from "../database/constants"
import { AncestorScheduledUnpublishLockError } from "../resource/resource.error"
import {
  createResourceWithBlob,
  getAncestorIndexPages,
  getBlobOfResource,
  getDescendantResourceIdsUnsafeForScheduledUnpublish,
  getLockingAncestorIndexPages,
  getPageById,
  resolveEffectiveResourceId,
  UNPUBLISH_PAGE_NOT_FOUND_MESSAGE,
  updateBlobById,
  updatePageById,
} from "../resource/resource.service"

export const createDefaultPage = ({
  layout,
}: {
  layout: (typeof NEW_PAGE_LAYOUT_VALUES)[number]
}) => {
  switch (layout) {
    case "content": {
      const contentDefaultPage = {
        layout: ISOMER_USABLE_PAGE_LAYOUTS.Content,
        page: {
          contentPageHeader: {
            summary: "This is the page summary",
            showThumbnail: false,
          },
        },
        content: [],
        version: "0.1.0",
      } satisfies UnwrapTagged<PrismaJson.BlobJsonContent>
      return contentDefaultPage
    }

    case "article": {
      const articleDefaultPage = {
        layout: ISOMER_USABLE_PAGE_LAYOUTS.Article,
        page: {
          date: format(new Date(), "dd/MM/yyyy"),
          category: "Feature Articles",
          articlePageHeader: { summary: "This is the page summary" },
        },
        content: [],
        version: "0.1.0",
      } satisfies UnwrapTagged<PrismaJson.BlobJsonContent>

      return articleDefaultPage
    }

    case "database": {
      const databaseDefaultPage = {
        layout: ISOMER_USABLE_PAGE_LAYOUTS.Database,
        page: {
          contentPageHeader: {
            summary: "This is the page summary",
            showThumbnail: false,
          },
          database: {
            dataSource: {
              type: "dgs", // we only support DGS creation on studio for now
              // Hardcoded: One of the most popular datasets on Data.gov.sg, so unlikely to be removed
              // Either way, this is just a placeholder, unlikely agency will publish with this
              resourceId: "d_3c55210de27fcccda2ed0c63fdd2b352",
            },
          },
        },
        content: [],
        version: "0.1.0",
      } satisfies UnwrapTagged<PrismaJson.BlobJsonContent>

      return databaseDefaultPage
    }

    default: {
      const _exhaustiveCheck: never = layout
      return _exhaustiveCheck
    }
  }
}

export const createFolderIndexPage = (title: string) => {
  return {
    version: "0.1.0",
    layout: ISOMER_USABLE_PAGE_LAYOUTS.Index,
    // NOTE: cannot use placeholder values here
    // because this are used for generation of breadcrumbs
    // and the page title
    page: {
      title,
      lastModified: new Date().toISOString(),
      contentPageHeader: { summary: `Pages in ${title}`, showThumbnail: false },
    },
    content: [DEFAULT_CHILDREN_PAGES_BLOCK],
  } satisfies UnwrapTagged<PrismaJson.BlobJsonContent> & {
    // Outside the schema, which ignores extra fields; publishing overwrites both.
    page: { title: string; lastModified: string }
  }
}

interface SchedulePublishParams {
  userId: string
  siteId: number
  pageId: number
  scheduledAt: Date
}

export const schedulePublish = async ({
  userId,
  siteId,
  pageId,
  scheduledAt,
}: SchedulePublishParams): Promise<Resource> => {
  if (isBefore(scheduledAt, new Date())) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Scheduled time must be in the future",
    })
  }

  return db.transaction().execute(async (tx) => {
    // pageId may be a Folder/Collection id shorthand for its landing page —
    // resolve inside the transaction, same as publishPageResource does via
    // getFullPageById, so the input contract matches the immediate-publish
    // flow exactly.
    const resolvedResourceId = await resolveEffectiveResourceId(tx, {
      resourceId: pageId,
      siteId,
    })
    // Fetch inside the transaction to avoid racing a concurrent update.
    const resource = await getPageById(tx, {
      resourceId: resolvedResourceId,
      siteId,
    })
    if (!resource) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Resource not found",
      })
    }
    if (resource.scheduledAt) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Page already has a scheduled action at ${format(resource.scheduledAt, "yyyy-MM-dd HH:mm")}`,
      })
    }

    // A pending ancestor scheduled-unpublish locks out scheduling a publish
    // underneath it, at any nesting depth, regardless of timing (see
    // getLockingAncestorIndexPages).
    const ancestorIndexPages = await getAncestorIndexPages(tx, {
      siteId,
      resourceId: resource.id,
    })
    const [lockingAncestor] = getLockingAncestorIndexPages(ancestorIndexPages)
    if (lockingAncestor?.scheduledAt) {
      throw new AncestorScheduledUnpublishLockError(
        lockingAncestor.scheduledAt,
        "publish this page",
      )
    }

    const updatedPage = await updatePageById(
      {
        id: resolvedResourceId,
        siteId,
        scheduledAt,
        scheduledBy: userId,
        scheduledAction: ScheduledAction.Publish,
      },
      tx,
    )
    if (!updatedPage) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to schedule page",
      })
    }
    await logResourceEvent(tx, {
      siteId,
      by: { id: userId },
      delta: { before: resource, after: updatedPage },
      eventType: AuditLogEvent.SchedulePublish,
    })
    return updatedPage
  })
}

interface ScheduleUnpublishParams {
  userId: string
  siteId: number
  pageId: number
  scheduledAt: Date
}

export const scheduleUnpublish = async ({
  userId,
  siteId,
  pageId,
  scheduledAt,
}: ScheduleUnpublishParams): Promise<Resource> => {
  if (isBefore(scheduledAt, new Date())) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Scheduled time must be in the future",
    })
  }

  return db.transaction().execute(async (tx) => {
    // pageId may be a Folder/Collection id shorthand for its landing page —
    // resolve inside the transaction, same as unpublishPageResource does via
    // getFullPageById, so the input contract matches unpublishPage exactly.
    const resolvedResourceId = await resolveEffectiveResourceId(tx, {
      resourceId: pageId,
      siteId,
    })
    const resource = await getPageById(tx, {
      resourceId: resolvedResourceId,
      siteId,
    })
    if (!resource) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: UNPUBLISH_PAGE_NOT_FOUND_MESSAGE,
      })
    }
    if (!resource.publishedVersionId) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "This page is not currently published",
      })
    }
    if (resource.scheduledAt) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Page already has a scheduled action at ${format(resource.scheduledAt, "yyyy-MM-dd HH:mm")}`,
      })
    }

    // Schedule-time analogue of unpublishPageResource's container-siblings
    // guard: block scheduling a folder/collection's landing page to unpublish
    // while another page inside it won't be safely down by then. The
    // execution-time guard still runs when this fires (see
    // unpublishPageResource) — this only gives the caller earlier feedback.
    if (resource.type === ResourceType.IndexPage && resource.parentId) {
      // resourceId here is the container (parent) whose subtree is walked;
      // the IndexPage being scheduled is itself part of that subtree and is
      // still published/unscheduled at this point, so it must be excluded
      // from the result the same way getPublishedDescendantResourceIds's
      // callers exclude the resource being unpublished (see
      // unpublishPageResource's container-siblings guard).
      const unsafeDescendantIds = (
        await getDescendantResourceIdsUnsafeForScheduledUnpublish(tx, {
          siteId,
          resourceId: resource.parentId,
          scheduledAt,
        })
      ).filter((id) => id !== resource.id)
      if (unsafeDescendantIds.length > 0) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "Some pages in this folder/collection will still be live at that time. Schedule or unpublish those pages first.",
        })
      }
    }

    const updatedPage = await updatePageById(
      {
        id: resolvedResourceId,
        siteId,
        scheduledAt,
        scheduledBy: userId,
        scheduledAction: ScheduledAction.Unpublish,
      },
      tx,
    )
    if (!updatedPage) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to schedule unpublish",
      })
    }
    await logResourceEvent(tx, {
      siteId,
      by: { id: userId },
      delta: { before: resource, after: updatedPage },
      eventType: AuditLogEvent.ScheduleUnpublish,
    })
    return updatedPage
  })
}

interface CancelSchedulePublishParams {
  userId: string
  siteId: number
  pageId: number
}

export const cancelSchedulePublish = async ({
  userId,
  siteId,
  pageId,
}: CancelSchedulePublishParams): Promise<Resource> => {
  return db.transaction().execute(async (tx) => {
    const resolvedResourceId = await resolveEffectiveResourceId(tx, {
      resourceId: pageId,
      siteId,
    })
    const resource = await getPageById(tx, {
      resourceId: resolvedResourceId,
      siteId,
    })
    if (!resource) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Resource not found",
      })
    }
    // A resource scheduled before scheduledAction existed has it as null;
    // the cron treats that null the same as Publish (see
    // schedulePublishingJob.ts), so cancellation must match that convention
    // rather than requiring an exact enum match.
    const effectiveScheduledAction =
      resource.scheduledAction ?? ScheduledAction.Publish
    if (
      !resource.scheduledAt ||
      effectiveScheduledAction !== ScheduledAction.Publish
    ) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message:
          "Unable to cancel schedule for a page that is not scheduled to be published",
      })
    }

    const updatedPage = await updatePageById(
      {
        id: resolvedResourceId,
        siteId,
        scheduledAt: null,
        scheduledBy: null,
        scheduledAction: null,
      },
      tx,
    )
    if (!updatedPage) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to cancel page schedule",
      })
    }
    await logResourceEvent(tx, {
      siteId,
      by: { id: userId },
      delta: { before: resource, after: updatedPage },
      eventType: AuditLogEvent.CancelSchedulePublish,
    })
    return updatedPage
  })
}

interface CancelScheduleUnpublishParams {
  userId: string
  siteId: number
  pageId: number
}

export const cancelScheduleUnpublish = async ({
  userId,
  siteId,
  pageId,
}: CancelScheduleUnpublishParams): Promise<Resource> => {
  return db.transaction().execute(async (tx) => {
    const resolvedResourceId = await resolveEffectiveResourceId(tx, {
      resourceId: pageId,
      siteId,
    })
    const resource = await getPageById(tx, {
      resourceId: resolvedResourceId,
      siteId,
    })
    if (!resource) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: UNPUBLISH_PAGE_NOT_FOUND_MESSAGE,
      })
    }
    const effectiveScheduledAction =
      resource.scheduledAction ?? ScheduledAction.Publish
    if (
      !resource.scheduledAt ||
      effectiveScheduledAction !== ScheduledAction.Unpublish
    ) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message:
          "Unable to cancel schedule for a page that is not scheduled to be unpublished",
      })
    }

    // Scheduling this container's own unpublish (or any ancestor's) required
    // this resource to already be dark, or scheduled to go dark, by that
    // time — see getDescendantResourceIdsUnsafeForScheduledUnpublish.
    // Cancelling this resource's own scheduled unpublish while that ancestor
    // lock still stands would leave it live past the ancestor's scheduled
    // unpublish, so it's locked the same way scheduling a new publish
    // underneath a locked ancestor is (see
    // getLockingAncestorIndexPages/AncestorScheduledUnpublishLockError).
    const ancestorIndexPages = await getAncestorIndexPages(tx, {
      siteId,
      resourceId: resource.id,
    })
    const [lockingAncestor] = getLockingAncestorIndexPages(ancestorIndexPages)
    if (lockingAncestor?.scheduledAt) {
      throw new AncestorScheduledUnpublishLockError(
        lockingAncestor.scheduledAt,
        "cancel this page's scheduled unpublish",
      )
    }

    const updatedPage = await updatePageById(
      {
        id: resolvedResourceId,
        siteId,
        scheduledAt: null,
        scheduledBy: null,
        scheduledAction: null,
      },
      tx,
    )
    if (!updatedPage) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to cancel scheduled unpublish",
      })
    }
    await logResourceEvent(tx, {
      siteId,
      by: { id: userId },
      delta: { before: resource, after: updatedPage },
      eventType: AuditLogEvent.CancelScheduleUnpublish,
    })
    return updatedPage
  })
}

// updatePageDraft and createPage are shared by the browser and the MCP tools.
// Callers check permissions first, as with every service.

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
  // ponytail: misses a page the publishing cron has claimed, as it clears
  // scheduledAt before publishing; the gap lasts one cron run.
  rejectScheduled?: boolean
  // Records the entry point, e.g. which MCP connection made the change.
  auditMetadata?: Record<string, unknown>
}

export const updatePageDraft = ({
  actor,
  siteId,
  pageId,
  content,
  expectedRevision,
  rejectScheduled = false,
  auditMetadata,
}: UpdatePageDraftParams) =>
  db.transaction().execute(async (tx) => {
    // Locks the page row, so concurrent draft saves run one at a time: each
    // logs the state it replaced, and none lands between the revision check
    // below and this save.
    const locked = await tx
      .selectFrom("Resource")
      .where("id", "=", String(pageId))
      .where("siteId", "=", siteId)
      .select("scheduledAt")
      .forUpdate()
      .executeTakeFirst()
    const resource = await getPageById(tx, { resourceId: pageId, siteId })
    if (!locked || !resource) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Resource not found" })
    }

    if (rejectScheduled && locked.scheduledAt) {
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
    // Re-read: a page's first draft sets its draftBlobId.
    const updatedResource = await getPageById(tx, {
      resourceId: pageId,
      siteId,
    })
    if (!updatedResource) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Resource not found" })
    }

    await logResourceEvent(tx, {
      siteId,
      by: actor,
      delta: {
        before: { blob: oldBlob, resource },
        after: { blob: updatedBlob, resource: updatedResource },
      },
      eventType: AuditLogEvent.ResourceUpdate,
      metadata: auditMetadata,
    })

    return { ...updatedBlob, revision: getPageRevision(updatedBlob.content) }
  })

type CreatePageParams = {
  actor: AuditActor
  siteId: number
  /** A folder, or a collection for its items. */
  folderId?: number
  title: string
  permalink: string
  auditMetadata?: Record<string, unknown>
} & (
  | {
      type?: typeof ResourceType.Page
      layout: (typeof NEW_PAGE_LAYOUT_VALUES)[number]
      /** Validated initial content; the layout's default template when omitted. */
      content?: UnwrapTagged<PrismaJson.BlobJsonContent>
    }
  | {
      type:
        | typeof ResourceType.CollectionPage
        | typeof ResourceType.CollectionLink
      /** Validated initial content. */
      content: UnwrapTagged<PrismaJson.BlobJsonContent>
    }
)

export const createPage = ({
  actor,
  siteId,
  folderId,
  title,
  permalink,
  auditMetadata,
  ...page
}: CreatePageParams) =>
  db
    .transaction()
    .execute(async (tx) => {
      const { resource, blob } = await createResourceWithBlob({
        db: tx,
        title,
        permalink,
        siteId,
        parentId: folderId ? String(folderId) : null,
        blobContent:
          "layout" in page
            ? (page.content ?? createDefaultPage({ layout: page.layout }))
            : page.content,
        type: page.type ?? ResourceType.Page,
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

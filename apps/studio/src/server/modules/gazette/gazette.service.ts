import type { Kysely, Transaction } from "kysely"
import type { z } from "zod"
import type { getPresignedPutUrlSchema } from "~/schemas/gazette"
import { TRPCError } from "@trpc/server"
import filenamify from "filenamify"
import { hasGazetteAccessEmailDomain } from "~/constants/toppan"
import { env } from "~/env.mjs"
import { GazetteCategories } from "~/features/gazettes/constants"
import { deleteObjectsFromSearchIndexByFilter } from "~/lib/algolia"
import { createBaseLogger } from "~/lib/logger"
import {
  copyFile,
  deleteFile,
  generateSignedGetUrl,
  generateSignedPutUrl,
  getGazetteObjectState,
} from "~/lib/s3"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"
import { type DB } from "~prisma/generated/generatedTypes"

import {
  buildGazetteObjectGroupFilter,
  objectGroupFromRef,
} from "@isomer/algolia"

import {
  generateTagsQueryString,
  getContentDispositionForKey,
  getContentTypeFromKey,
} from "../asset/asset.service"
import { db, ResourceType, sql } from "../database"
import { isActiveIsomerAdmin } from "../permissions/permissions.service"
import {
  EGAZETTE_DOCUMENT_INDEX,
  ISOMER_UA,
  SEARCHSG_BASE_URL,
} from "../searchsg/searchsg.service"

export const generateDocumentId = (url: string, resourceId: string): string =>
  `${url}-${resourceId}`

const { S3_GAZETTE_BUCKET_NAME } = env
const logger = createBaseLogger({ path: "gazette.service" })

// SearchSG error bodies are unbounded and may echo submitted documents
const MAX_SEARCHSG_ERROR_LENGTH = 500

/**
 * Throws FORBIDDEN unless the user has an allowed email domain or is a Core/Migrator IsomerAdmin.
 *
 * Without this check, anyone with site read/edit permission could call
 * gazette procedures directly with the gazette collection id.
 */
export const assertGazetteAccess = async (userId: string): Promise<void> => {
  const user = await db
    .selectFrom("User")
    .where("id", "=", userId)
    .select("email")
    .executeTakeFirst()

  if (!user) {
    // protectedProcedure already validated the session above us, so a missing
    // User row here is server-state inconsistency, not an auth failure.
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" })
  }

  if (hasGazetteAccessEmailDomain(user.email)) {
    return
  }

  const isCoreAdmin = await isActiveIsomerAdmin(userId, [
    IsomerAdminRole.Core,
    IsomerAdminRole.Migrator,
  ])
  if (!isCoreAdmin) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have access to the gazette feature",
    })
  }
}

/**
 * Finds a CollectionLink resource in the given collection whose draft or
 * published blob has a matching filename (last segment of page.ref).
 *
 * Used to detect duplicate file IDs before create/update.
 */
export const findCollectionLinkWithFilename = async ({
  trx = db,
  siteId,
  parentId,
  filename,
  excludeId,
}: {
  trx?: Kysely<DB> | Transaction<DB>
  siteId: number
  parentId: string | null
  filename: string
  excludeId?: string
}) => {
  let query = trx
    .selectFrom("Resource")
    .leftJoin("Blob as DraftBlob", "Resource.draftBlobId", "DraftBlob.id")
    .leftJoin("Version", "Resource.publishedVersionId", "Version.id")
    .leftJoin("Blob as PublishedBlob", "Version.blobId", "PublishedBlob.id")
    .where("Resource.siteId", "=", siteId)
    .where("Resource.parentId", "=", parentId)
    .where("Resource.type", "=", ResourceType.CollectionLink)
    .where(
      sql<boolean>`(
        split_part("DraftBlob"."content"->'page'->>'ref', '/', -1) = ${filename}
        OR split_part("PublishedBlob"."content"->'page'->>'ref', '/', -1) = ${filename}
      )`,
    )
    .select([
      "Resource.id",
      "Resource.scheduledAt",
      "Resource.publishedVersionId",
      sql<string | null>`"DraftBlob"."content"->'page'->>'ref'`.as("draftRef"),
    ])

  if (excludeId) {
    query = query.where("Resource.id", "!=", excludeId)
  }

  return query.executeTakeFirst()
}

export const getPresignedPutUrl = async ({
  siteId,
  resourceId,
  gazetteId,
  year,
  category,
  subcategory,
  subcategoryId,
  notificationNumber,
  fileName,
  fileSize,
  tags,
}: z.infer<typeof getPresignedPutUrlSchema>) => {
  const filename = filenamify(fileName, { replacement: "-" })
  const key = `${year}/${category}/${subcategory}/${filename}`

  // The browser uploads before create/update checks the file ID. Reject a
  // duplicate here so even a failed submission cannot retag a live PDF.
  const existing = await findCollectionLinkWithFilename({
    siteId,
    parentId: resourceId,
    filename,
  })
  if (
    existing &&
    (existing.id !== gazetteId ||
      existing.publishedVersionId !== null ||
      !existing.scheduledAt)
  ) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "A gazette with the same file ID already exists",
    })
  }

  // A rejected notification number would otherwise leave the new key
  // occupied, blocking the corrected submission.
  await assertUniqueNotificationNumber({
    siteId,
    parentId: resourceId,
    notificationNumber,
    publishYear: String(year),
    category,
    subCategory: subcategoryId ?? subcategory,
    excludeId: gazetteId,
  })

  // Cancel and delete leave the PDF in place, so the DB check alone cannot
  // tell a live PDF from a reusable one.
  const object = await getGazetteObjectState({
    Bucket: S3_GAZETTE_BUCKET_NAME,
    Key: key,
  })
  // Rescheduling doesn't retag the PDF, so this scheduled gazette's own
  // record (checked above) outranks its PDF's tag.
  const isOwnPdf = existing?.draftRef === `/${key}`
  if (object?.isPublished && !isOwnPdf) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "A gazette with the same file ID already exists",
    })
  }

  // Don't leave a replacement URL valid once the gazette or the PDF it
  // replaces is due.
  const objectScheduledAt = isOwnPdf ? undefined : object?.scheduledAt
  const dueTimes = [existing?.scheduledAt, objectScheduledAt].flatMap((date) =>
    date ? [date.getTime()] : [],
  )
  const secondsUntilPublish =
    dueTimes.length > 0
      ? Math.floor((Math.min(...dueTimes) - Date.now()) / 1000)
      : undefined
  if (secondsUntilPublish !== undefined && secondsUntilPublish <= 0) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "This gazette is due for publication. Refresh the gazette list.",
    })
  }

  // Pin the PUT to the object checked above, or to an empty key, so a
  // concurrent upload or publish in between makes S3 reject it.
  const ifMatch = object?.eTag
  const ifNoneMatch = object ? undefined : "*"
  const contentType = getContentTypeFromKey(key)
  const contentDisposition = getContentDispositionForKey(key)
  const stringifiedTags = tags && generateTagsQueryString(tags)

  const presignedPutUrl = await generateSignedPutUrl(
    {
      Bucket: S3_GAZETTE_BUCKET_NAME,
      Key: key,
      ContentType: contentType,
      ContentDisposition: contentDisposition,
      ContentLength: fileSize,
      Tagging: tags && stringifiedTags,
      IfMatch: ifMatch,
      IfNoneMatch: ifNoneMatch,
    },
    secondsUntilPublish,
  )
  return {
    fileKey: key,
    presignedPutUrl,
    contentType,
    contentDisposition,
    ifMatch,
    ifNoneMatch,
  }
}

export const getPresignedGetUrl = async ({
  key,
}: {
  key: string
}): Promise<string> => {
  return generateSignedGetUrl({
    Bucket: S3_GAZETTE_BUCKET_NAME,
    Key: key,
  })
}

/**
 * Copy `sourceKey` to a new key derived by replacing the filename segment with
 * `newFileName`. Does NOT delete the source — the caller is responsible for
 * scheduling the soft-delete *after* whatever DB write references the new key
 * has committed, so a tx rollback never leaves a resource pointing at a
 * tombstoned object.
 */
export const copyFileWithNewName = async ({
  sourceKey,
  newFileName,
}: {
  sourceKey: string
  newFileName: string
}): Promise<string> => {
  const parts = sourceKey.split("/")
  // NOTE: This is in `/year/category/subcategory/filename` format
  if (parts.length < 4) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid source key format",
    })
  }
  const prefix = parts.slice(0, 3).join("/")

  // Build new key with sanitized new filename
  const sanitizedFileName = filenamify(newFileName, { replacement: "-" })
  const newKey = `${prefix}/${sanitizedFileName}`

  // Copy to new location. The aws-sdk v3 CopyObjectCommand defaults
  // `TaggingDirective` to `COPY`, so the ISOMER_STATUS tag (and any other
  // object tags) carry over without us having to set them explicitly.
  await copyFile({
    SourceKey: sourceKey,
    DestKey: newKey,
    Bucket: S3_GAZETTE_BUCKET_NAME,
  })

  return newKey
}

export const markFileAsDeleted = async ({ key }: { key: string }) => {
  await deleteFile({
    Key: key,
    Bucket: S3_GAZETTE_BUCKET_NAME,
  })
}

/**
 * Remove a gazette document from the SearchSG index.
 */
export const removeGazetteFromSearchIndex = async (
  ref: string,
  resourceId: string,
): Promise<void> => {
  const documentId = generateDocumentId(ref, resourceId)
  const { accessToken, tokenType } = await getSearchSGAuthToken()
  const response = await fetch(
    `${SEARCHSG_BASE_URL}/v2/indexes/${EGAZETTE_DOCUMENT_INDEX}/documents`,
    {
      method: "POST",
      headers: {
        Authorization: `${tokenType} ${accessToken}`,
        "Content-Type": "application/json",
        "User-Agent": ISOMER_UA,
      },
      body: JSON.stringify({ documentsToDelete: [documentId] }),
    },
  )

  if (!response.ok) {
    const errorText = await response.text()
    logger.warn(
      { status: response.status, documentId, error: errorText },
      "Failed to remove gazette from search index",
    )
    throw new TRPCError({
      message: "Failed to remove gazette from search index",
      code: "PRECONDITION_FAILED",
    })
  }
}

/**
 * Mark a gazette asset as deleted in S3. Throws on failure — silent failure
 * here would leave the PDF publicly reachable after the gazette is "deleted"
 * from SearchSG and the DB, defeating the purpose of the grace-period delete.
 *
 * On failure we also log the public URL so ops has a recovery target — by
 * this point SearchSG removal has already succeeded, so the gazette is
 * deindexed but still reachable at this URL until the soft-delete completes.
 */
export const deleteGazetteAsset = async (ref: string): Promise<void> => {
  const key = ref.slice(1) // Remove leading slash
  try {
    await markFileAsDeleted({ key })
  } catch (err) {
    const publicUrl = `https://${env.S3_GAZETTE_DOMAIN_NAME}${ref}`
    logger.error(
      { err, key, publicUrl },
      "Failed to soft-delete gazette in S3; the file may still be publicly reachable at publicUrl until manually cleaned up",
    )
    throw err
  }
}

const getSearchSGAuthToken = async () => {
  const response = await fetch(`${SEARCHSG_BASE_URL}/v1/auth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${env.SEARCHSG_API_KEY}`,
      "User-Agent": ISOMER_UA,
    },
  })

  if (!response.ok) {
    throw new Error(`Failed to get SearchSG auth token: ${response.statusText}`)
  }

  const { accessToken, tokenType } = (await response.json()) as {
    accessToken: string
    tokenType: string
  }

  return { accessToken, tokenType }
}

export interface PushDocument {
  documentId: string
  title: string
  url: string
  contentType: string
  content: string
  date: string
  categories: string[]
}

/**
 * Remove all Algolia records for a gazette identified by its S3 ref.
 *
 * Deletes by objectGroup filter rather than individual objectIDs because the
 * number of chunks is not known at delete time (Algolia's deleteBy handles the
 * fan-out). resourceId is not needed for Algolia — objectGroup is the unique
 * dedup key for all of a gazette's records.
 *
 * The objectGroup value is wrapped in double quotes in the filter expression
 * because it contains forward slashes and a dot (e.g. "2026/cat/sub/file.pdf")
 * which Algolia's filter parser would otherwise mis-tokenise.
 */
export const removeGazetteFromAlgolia = async (ref: string): Promise<void> => {
  const objectGroup = objectGroupFromRef(ref)
  try {
    await deleteObjectsFromSearchIndexByFilter(
      buildGazetteObjectGroupFilter(objectGroup),
    )
  } catch (error) {
    logger.warn({ error, objectGroup }, "Failed to remove gazette from Algolia")
    throw new TRPCError({
      message: "Failed to remove gazette from search index",
      code: "PRECONDITION_FAILED",
    })
  }
}

export const pushDocumentsForIngestion = async (documents: PushDocument[]) => {
  if (documents.length === 0) {
    return
  }

  const { accessToken, tokenType } = await getSearchSGAuthToken()

  const response = await fetch(
    `${SEARCHSG_BASE_URL}/v2/indexes/${EGAZETTE_DOCUMENT_INDEX}/documents`,
    {
      method: "POST",
      headers: {
        Authorization: `${tokenType} ${accessToken}`,
        "Content-Type": "application/json",
        "User-Agent": ISOMER_UA,
      },
      body: JSON.stringify({ documentsToAdd: documents }),
    },
  )

  if (!response.ok) {
    const errorText = (await response.text()).slice(
      0,
      MAX_SEARCHSG_ERROR_LENGTH,
    )
    logger.error(
      {
        status: response.status,
        error: errorText,
        documentIds: documents.map(({ documentId }) => documentId),
      },
      "Failed to push documents for ingestion",
    )
    throw new Error(
      `Failed to push documents for ingestion: ${response.statusText} ${errorText}`,
    )
  }

  logger.info(
    { count: documents.length },
    "Successfully pushed documents for ingestion",
  )
}

/**
 * Detects whether another gazette in the same collection already uses the
 * given notification number. A gazette is a duplicate when it shares the
 * same notification number, category and publish year. For non-Government
 * Gazette categories the subcategory must match too — Government Gazette
 * numbers are unique within the category, not the subcategory.
 *
 * Gazette metadata lives in the resource's draft (or published) blob:
 * `content.page.{description,category,date,tagged}`. `date` is stored as a
 * "dd/MM/yyyy" string, so the year is its third "/"-delimited segment.
 * Deleted gazettes are hard-deleted, so no soft-delete filter is needed.
 */
export const assertUniqueNotificationNumber = async ({
  trx = db,
  siteId,
  parentId,
  notificationNumber,
  publishYear,
  category,
  subCategory,
  excludeId,
}: {
  trx?: Kysely<DB> | Transaction<DB>
  siteId: number
  parentId: string | null
  notificationNumber?: string
  publishYear: string
  category: string
  subCategory: string
  excludeId?: string
}): Promise<void> => {
  if (!notificationNumber) return
  const isGovernmentGazette = category === GazetteCategories.GovernmentGazettes

  const content = sql`COALESCE("DraftBlob"."content", "PublishedBlob"."content")`

  let query = trx
    .selectFrom("Resource")
    .leftJoin("Blob as DraftBlob", "Resource.draftBlobId", "DraftBlob.id")
    .leftJoin("Version", "Resource.publishedVersionId", "Version.id")
    .leftJoin("Blob as PublishedBlob", "Version.blobId", "PublishedBlob.id")
    .where("Resource.siteId", "=", siteId)
    .where("Resource.parentId", "=", parentId)
    .where("Resource.type", "=", ResourceType.CollectionLink)
    .where(
      sql<boolean>`${content}->'page'->>'description' = ${notificationNumber}`,
    )
    .where(sql<boolean>`${content}->'page'->>'category' = ${category}`)
    .where(
      sql<boolean>`split_part(${content}->'page'->>'date', '/', 3) = ${publishYear}`,
    )
    .select("Resource.id")

  // Government gazettes are unique within category, not subcategory.
  if (!isGovernmentGazette) {
    query = query.where(
      sql<boolean>`${content}->'page'->'tagged'->>0 = ${subCategory}`,
    )
  }

  if (excludeId) {
    query = query.where("Resource.id", "!=", excludeId)
  }

  if (await query.executeTakeFirst()) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "A gazette with the same notification number already exists",
    })
  }
}

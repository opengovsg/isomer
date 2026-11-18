import type { z } from "zod"
import type {
  getPresignedPutUrlSchema,
  SiteWideAssetSource,
} from "~/schemas/asset"
import { IMAGE_ACCEPTED_MIME_TYPE_MAPPING } from "@opengovsg/isomer-components"
import { TRPCError } from "@trpc/server"
import { create as createContentDisposition } from "content-disposition"
import { randomUUID } from "crypto"
import filenamify from "filenamify"
import { env } from "~/env.mjs"
import { FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING } from "~/lib/fileUpload"
import { createBaseLogger } from "~/lib/logger"
import {
  deleteFile,
  generateSignedGetUrl,
  generateSignedPutUrl,
  listObjectKeys,
  putObjectDirect,
} from "~/lib/s3"
import { getServerDomPurify } from "~/lib/server-dom-purify"
import {
  AssetLinkSource,
  AssetStatus,
  AuditLogEvent,
} from "~prisma/generated/generatedEnums"

import type { DB, Transaction, User } from "../database"
import type { AssetPermissionsProps } from "../permissions/permissions.type"
import { logAssetEvent } from "../audit/audit.service"
import { db } from "../database"
import { bulkValidateUserPermissionsForResources } from "../permissions/permissions.service"

const logger = createBaseLogger({ path: "asset.service" })
const bucket = env.NEXT_PUBLIC_S3_ASSETS_BUCKET_NAME

// Blocks public reads at the Access Point until a published page uses the asset
export const PRIVATE_ASSET_TAG = { key: "private", value: "true" }

export interface UploadConfig {
  presignedPutUrl: string
  contentType: string
  contentDisposition: string
}

// Server-side allowlist: extension (lowercase, e.g. ".jpg") -> MIME (used for signed upload metadata)
const EXTENSION_TO_MIME: Record<string, string> = {
  ...IMAGE_ACCEPTED_MIME_TYPE_MAPPING,
  ...FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING,
}

// NOTE: The format that s3 expects is in this format:
// Tagging: "key1=value1&key2=value2"
export const generateTagsQueryString = (
  tags: { key: string; value: string }[],
) => {
  const entries = tags.map(({ key, value }) => `${key}=${value}`)
  return entries.join("&")
}

export const getFilenameFromKey = (key: string): string =>
  key.split("/").pop() ?? ""

const getExtensionFromFilename = (filename: string): string =>
  filename.includes(".") ? filename.substring(filename.lastIndexOf(".")) : ""

/**
 * Derive trusted Content-Type from key. Key is only produced after schema validation,
 * so the file extension is always from the allowlist.
 */
export const getContentTypeFromKey = (key: string): string => {
  const ext = getExtensionFromFilename(getFilenameFromKey(key).toLowerCase())
  return EXTENSION_TO_MIME[ext] ?? "application/octet-stream"
}

/**
 * Build Content-Disposition for signed upload (inline; filename for download hint).
 */
export const getContentDispositionForKey = (key: string): string => {
  return createContentDisposition(getFilenameFromKey(key), { type: "inline" })
}

// Permissions for assets share the same permissions as resources preferentially
// because the underlying assumption is that the asset is tied to the resource,
// otherwise it will default to the root level permissions of the site
export const validateUserPermissionsForAsset = async ({
  resourceId,
  action,
  userId,
  siteId,
}: AssetPermissionsProps) => {
  if (!resourceId) {
    // No resourceId means that this is a site-level asset
    // so we check for site-level permissions
    await bulkValidateUserPermissionsForResources({
      resourceIds: [],
      action,
      userId,
      siteId,
    })
    return
  }

  const resource = await db
    .selectFrom("Resource")
    .where("id", "=", resourceId)
    .where("siteId", "=", siteId)
    .executeTakeFirst()

  if (!resource) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "The requested resource does not exist",
    })
  }

  await bulkValidateUserPermissionsForResources({
    resourceIds: [resourceId],
    action,
    userId,
    siteId,
  })
}

type GetFileKeyProps = Pick<
  z.infer<typeof getPresignedPutUrlSchema>,
  "siteId" | "fileName"
>
export const getFileKey = ({ siteId, fileName }: GetFileKeyProps) => {
  // NOTE: We're using a random folder name to prevent collisions
  const folderName = randomUUID()
  const sanitizedFileName = filenamify(fileName, { replacement: "-" })

  return `${siteId}/${folderName}/${sanitizedFileName}`
}

export const doAllFileKeysBelongToSite = ({
  fileKeys,
  siteId,
}: {
  fileKeys: string[]
  siteId: number
}) => {
  return fileKeys.every((key) => key.startsWith(`${siteId}/`))
}

export const getPresignedPutUrl = async ({
  key,
  fileSize,
  tags,
}: {
  key: string
  fileSize: number
  tags?: { key: string; value: string }[]
}): Promise<UploadConfig> => {
  const contentType = getContentTypeFromKey(key)
  const contentDisposition = getContentDispositionForKey(key)
  const presignedPutUrl = await generateSignedPutUrl({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
    ContentDisposition: contentDisposition,
    ContentLength: fileSize,
    Tagging: tags && generateTagsQueryString(tags),
  })
  return { presignedPutUrl, contentType, contentDisposition }
}

const BARE_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Marks a key as server-generated (vs. uploader-provided). Referenced by
// downstream bake logic that needs to recognise/strip it, so it's a shared
// constant rather than a literal repeated at each call site.
export const BAKED_FILE_PREFIX = "baked-"

/**
 * Derive a human-friendly base name for a bake leaf from the TRUE original key,
 * so the baked file keeps the uploader's filename (e.g. "beach-photo") instead
 * of an opaque "baked-<uuid>". Derived from the original (not a previous bake),
 * so re-edits stay "beach-photo-<newuuid>" without accumulating. Legacy
 * originals that are themselves baked keys — or have no recoverable name — fall
 * back to "image".
 */
export const deriveBakeBaseName = (originalKey: string): string => {
  const leaf = originalKey.split("/").pop() ?? ""
  let base = leaf.replace(/\.[^.]+$/, "") // drop extension
  if (base.startsWith(BAKED_FILE_PREFIX))
    base = base.slice(BAKED_FILE_PREFIX.length) // legacy prefix
  if (BARE_UUID_PATTERN.test(base)) return "image" // legacy baked key, no real name
  // filenamify strips path separators and unsafe chars, so originalKey can't
  // inject a path segment into the key.
  return filenamify(base, { replacement: "-" }) || "image"
}

/**
 * Derive a bake key from the source image's current location, keeping the
 * uploader's filename in the leaf. Folder comes from the current `src`; the
 * display base name comes from `originalKey` (the true original).
 */
export const deriveBakeKey = ({
  src,
  originalKey,
  ext,
  siteId,
}: {
  src: string
  originalKey: string
  ext: string
  siteId: number
}): string => {
  // Bridge relative path to full URL
  const fullUrl = `https://${env.NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME}${src}`
  const key = parseAssetUrlToKey(fullUrl)

  if (!key) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid image source URL",
    })
  }

  // Extract folder: drop the leaf (last segment) from `${siteId}/${uuid}/${file}`
  const folder = key.substring(0, key.lastIndexOf("/"))

  // Defense-in-depth: assert folder belongs to this site
  if (!doAllFileKeysBelongToSite({ fileKeys: [folder], siteId })) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Image source does not belong to this site",
    })
  }

  // Mint a server leaf that preserves the uploader's filename, with a fresh
  // UUID for uniqueness (and to stay distinct from the original leaf).
  return `${folder}/${deriveBakeBaseName(originalKey)}-${randomUUID()}.${ext}`
}

class AssetNotFoundError extends Error {}

// Refuses anything but `<siteId>/<uuid>/<file>`: a key without a folder would
// make the prefix empty and select every object in the bucket
export const getAssetFolder = (key: string) => {
  if (!ASSET_KEY_PATTERN.test(key)) {
    throw new Error(`Not an asset key: ${key}`)
  }

  return key.slice(0, key.lastIndexOf("/") + 1)
}

interface RegisterAssetUploadProps {
  siteId: number
  key: string
  by: User
  resourceId?: string
  source?: SiteWideAssetSource
}

// Runs before any bytes reach S3 so that no uploaded object goes untracked.
// Without a link target the asset is registered unlinked; its links come from
// later saves.
export const registerAssetUpload = async (
  tx: Transaction<DB>,
  { siteId, key, by, resourceId, source }: RegisterAssetUploadProps,
) => {
  const asset = await tx
    .insertInto("Asset")
    .values({ siteId, s3Key: key, uploadedBy: by.id })
    .returningAll()
    .executeTakeFirstOrThrow()

  if (resourceId !== undefined) {
    await tx
      .insertInto("AssetLink")
      .values({
        assetId: asset.id,
        resourceId,
        source: AssetLinkSource.RESOURCE,
      })
      .execute()
  } else if (source !== undefined) {
    await tx
      .insertInto("AssetLink")
      .values({ assetId: asset.id, source })
      .execute()
  }

  await logAssetEvent(tx, {
    eventType: AuditLogEvent.AssetCreate,
    delta: { before: null, after: asset },
    by,
    siteId,
  })

  return asset
}

// The server's own PUT is the completion signal for SVGs. A fresh upload has
// no usage yet, so its 90-day clock starts now.
export const markSvgUploaded = async (assetId: string) => {
  await db
    .updateTable("Asset")
    .set({ status: AssetStatus.UPLOADED, unreferencedAt: new Date() })
    .where("id", "=", assetId)
    .where("status", "=", AssetStatus.PENDING_UPLOAD)
    .execute()
}

// AssetLink.resourceId is RESTRICT, so a delete must clear links for the
// resource and every descendant that Resource.parent will cascade to.
// Removing the assets this orphans is left to the removal flow.
export const deleteAssetLinksForResourceTree = async (
  tx: Transaction<DB>,
  { siteId, resourceIds }: { siteId: number; resourceIds: string[] },
) => {
  if (resourceIds.length === 0) return

  const deletedLinks = await tx
    .withRecursive("subtree", (eb) =>
      eb
        .selectFrom("Resource")
        .where("Resource.siteId", "=", siteId)
        .where("Resource.id", "in", resourceIds)
        .select("Resource.id")
        // `union` dedupes, so a cyclic parent chain cannot recurse forever
        .union((fb) =>
          fb
            .selectFrom("Resource")
            .innerJoin("subtree", "subtree.id", "Resource.parentId")
            .where("Resource.siteId", "=", siteId)
            .select("Resource.id"),
        ),
    )
    .deleteFrom("AssetLink")
    .where("AssetLink.resourceId", "in", (eb) =>
      eb.selectFrom("subtree").select("subtree.id"),
    )
    .returning("AssetLink.assetId")
    .execute()

  const assetIds = [...new Set(deletedLinks.map(({ assetId }) => assetId))]
  if (assetIds.length === 0) return

  await tx
    .updateTable("Asset")
    .set({ unreferencedAt: new Date() })
    .where("Asset.id", "in", assetIds)
    .where("Asset.status", "=", AssetStatus.UPLOADED)
    .where("Asset.unreferencedAt", "is", null)
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom("AssetLink")
            .whereRef("AssetLink.assetId", "=", "Asset.id")
            .where((ub) =>
              ub.or([
                ub("AssetLink.usedInDraft", "=", true),
                ub("AssetLink.usedInPublished", "=", true),
              ]),
            )
            .select("AssetLink.id"),
        ),
      ),
    )
    .execute()
}

// Tags every object in the asset's folder, not just the original: CloudFront
// serves the .webp/.avif renditions in its place, so an untagged rendition
// keeps the asset live. A folder with renditions but no original still counts
// as deleted, since nothing in it can be served afterwards.
const markFileAsDeleted = async ({ key }: { key: string }) => {
  const folderKeys = await listObjectKeys({
    Bucket: bucket,
    Prefix: getAssetFolder(key),
  })

  if (folderKeys.length === 0) {
    throw new AssetNotFoundError(key)
  }

  for (const Key of folderKeys) {
    await deleteFile({ Key, Bucket: bucket })
  }
}

export interface DeleteAssetByUrlResult {
  url: string
  key?: string
  success: boolean
  error?: string
}

// Matches the key shape produced by getFileKey: `${siteId}/${uuid}/${fileName}`.
// Rejects anything else (extra/missing path segments, a non-UUID folder) so an
// admin-submitted URL can only ever resolve to a key in that canonical shape,
// never to an arbitrary object that happens to share a pathname.
const ASSET_KEY_PATTERN =
  /^\d+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[^/]+$/i

// `decodeURIComponent` throws on a raw '%' that isn't part of a valid
// escape — but filenamify doesn't strip '%' from filenames, so a
// legitimately uploaded "cover-100%.png" produces a URL `decodeURIComponent`
// can't parse whole. Decoding only maximal runs of valid %XX triplets (a
// multi-byte UTF-8 character is exactly such a run, e.g. "%C3%A9") and
// leaving everything else — including a stray '%' — untouched handles both
// without throwing.
const decodePercentEncodedRuns = (input: string): string =>
  input.replace(/(?:%[0-9a-fA-F]{2})+/g, (run) => {
    try {
      return decodeURIComponent(run)
    } catch {
      return run
    }
  })

// Parses a full asset URL (e.g.
// https://isomer-user-content.by.gov.sg/36/uuid/picture.png) into its S3 key.
// Only URLs on the configured asset domain, with a pathname in the canonical
// `${siteId}/${uuid}/${fileName}` shape, resolve to a key — anything else
// (wrong host, extra path segments, a non-UUID folder) returns null so a
// mistyped or malicious URL can't be mapped onto an unrelated S3 object.
export const parseAssetUrlToKey = (url: string): string | null => {
  const trimmed = url.trim()
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }

  if (parsed.hostname !== env.NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME) {
    return null
  }

  // `parsed.pathname` alone drops everything from an unescaped `#` onward
  // — WHATWG treats it as the start of a fragment. Isomer never appends a
  // real navigational fragment to an asset URL (these are direct file
  // links, not page links with anchors), and filenamify's
  // reserved-character list doesn't strip `#`, so a `#` here is always a
  // literal filename character produced by Studio's own (unencoded) URL
  // generation — reattaching `.hash` recovers it. `.search` (a real
  // `?query`) is deliberately left out: filenamify does strip `?`, so a
  // real asset key can never contain one.
  const rawPath = parsed.pathname + parsed.hash
  const key = decodePercentEncodedRuns(rawPath.slice(1))
  return ASSET_KEY_PATTERN.test(key) ? key : null
}

// Soft-deletes arbitrary asset URLs across sites (OGP-admin takedowns); one bad
// URL doesn't abort the rest.
export const deleteAssetsByUrl = async (
  urls: string[],
): Promise<DeleteAssetByUrlResult[]> => {
  return Promise.all(
    urls.map(async (url): Promise<DeleteAssetByUrlResult> => {
      const key = parseAssetUrlToKey(url)
      if (!key) {
        return { url, success: false, error: "Invalid asset URL" }
      }

      try {
        await markFileAsDeleted({ key })
        return { url, key, success: true }
      } catch (error) {
        if (error instanceof AssetNotFoundError) {
          return { url, key, success: false, error: "Asset not found" }
        }

        logger.error(
          { url, key, error },
          "Failed to soft-delete asset via deleteAssetsByUrl",
        )
        return {
          url,
          key,
          success: false,
          error: "Failed to delete asset",
        }
      }
    }),
  )
}

export const getPresignedGetUrl = async ({
  key,
}: {
  key: string
}): Promise<string> => {
  return generateSignedGetUrl({ Bucket: bucket, Key: key })
}

export const sanitizeSvg = (content: string): string => {
  // Must run BEFORE parsing. Entity expansion (e.g. billion-laughs) happens
  // inside DOMParser.parseFromString — DOMPurify only sees the resulting DOM
  // and cannot intercept it. No sanitization library operates at this layer.
  if (/<!ENTITY/i.test(content)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "SVG contains disallowed XML entities",
    })
  }

  const { DOMParser, DOMPurify } = getServerDomPurify()

  const doc = new DOMParser().parseFromString(content, "image/svg+xml")

  if (doc.getElementsByTagName("parsererror").length > 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "SVG failed to parse as valid XML",
    })
  }

  const root = doc.documentElement
  if (
    root.localName !== "svg" ||
    root.namespaceURI !== "http://www.w3.org/2000/svg"
  ) {
    logger.warn(
      { localName: root.localName, namespaceURI: root.namespaceURI },
      "SVG rejected: root element is not a valid SVG element",
    )
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Root element is not a valid SVG element",
    })
  }

  // DOMPurify's svg+svgFilters profile is the actual security boundary — it strips
  // all on* event handlers and dangerous elements by default. The explicit lists
  // below are defense-in-depth for the highest-risk items; do not treat them as
  // exhaustive. Adding an entry here does not replace the profile's coverage.
  const sanitized = DOMPurify.sanitize(content, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject", "use"],
    FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover"],
  })

  return sanitized
}

export const putFileDirect = async ({
  key,
  body,
  tags,
}: {
  key: string
  body: string
  tags?: { key: string; value: string }[]
}): Promise<void> => {
  const contentType = getContentTypeFromKey(key)
  const contentDisposition = getContentDispositionForKey(key)
  await putObjectDirect({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    ContentDisposition: contentDisposition,
    Tagging: tags && generateTagsQueryString(tags),
  })
}

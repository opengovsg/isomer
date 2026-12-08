import { IMAGE_ACCEPTED_MIME_TYPE_MAPPING } from "@opengovsg/isomer-components"
import { z } from "zod"
import {
  FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING,
  MAX_FILE_SIZE_BYTES,
  MAX_IMG_FILE_SIZE_BYTES,
  MAX_SVG_FILE_SIZE_BYTES,
} from "~/lib/fileUpload"
import { BAKEABLE_EXTENSIONS } from "~/lib/imageBake"
import { formatFileSizeLimit } from "~/utils/formatFileSizeLimit"
import { AssetLinkSource } from "~prisma/generated/generatedEnums"

// Combine allowed extensions from existing constants
const ALLOWED_EXTENSIONS = [
  ...Object.keys(IMAGE_ACCEPTED_MIME_TYPE_MAPPING),
  ...Object.keys(FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING),
]

const fileNameStartingCharRefine = (s: string) => /^[a-zA-Z0-9\-_]/.test(s)
const fileNameStartingCharMessage =
  "File name must start with a letter, number, hyphen, or underscore"

const fileNameSchema = z
  .string({
    error: "Missing file name",
  })
  .refine(fileNameStartingCharRefine, {
    error: fileNameStartingCharMessage,
  })
  .refine(
    (fileName) => {
      if (!fileName.includes(".")) {
        return false
      }

      const extension = fileName
        .toLowerCase()
        .substring(fileName.lastIndexOf("."))

      // SVGs must go through the dedicated uploadSvg endpoint which
      // sanitizes the content server-side before uploading to S3.
      // The presigned PUT path never sees the file bytes, so it cannot
      // validate or strip embedded scripts/event handlers.
      if (extension === ".svg") return false

      return ALLOWED_EXTENSIONS.includes(extension)
    },
    {
      error: "File type not allowed. Please upload a supported file type.",
    },
  )

const fileSizeSchema = z
  .number({ error: "Missing file size" })
  .int()
  .min(1, { error: "File size must be greater than 0 bytes" })

// Cross-field: the size limit that applies to `fileSize` depends on `fileName`'s
// extension, so it can't be expressed as a per-field constraint. Shared between
// `getPresignedPutUrlSchema` and `fileNameAndSizeSchema` so both stay in sync.
const fileSizeRefine = (
  { fileName, fileSize }: { fileName: string; fileSize: number },
  ctx: z.RefinementCtx,
) => {
  const extension = fileName.toLowerCase().substring(fileName.lastIndexOf("."))
  const maxFileSize =
    extension in IMAGE_ACCEPTED_MIME_TYPE_MAPPING
      ? MAX_IMG_FILE_SIZE_BYTES
      : MAX_FILE_SIZE_BYTES
  if (fileSize <= maxFileSize) return

  ctx.addIssue({
    code: "custom",
    path: ["fileSize"],
    message: `File size must not exceed ${formatFileSizeLimit({ bytes: maxFileSize })}`,
  })
}

// Page uploads link to their resource; uploads from site settings name the
// site-wide section instead
export const siteWideAssetSourceSchema = z.enum([
  AssetLinkSource.SITE_CONFIG,
  AssetLinkSource.NAVBAR,
  AssetLinkSource.FOOTER,
])
export type SiteWideAssetSource = z.infer<typeof siteWideAssetSourceSchema>

const assetLinkTargetRefine = (
  { resourceId, source }: { resourceId?: string; source?: SiteWideAssetSource },
  ctx: z.RefinementCtx,
) => {
  if (resourceId === undefined || source === undefined) return

  ctx.addIssue({
    code: "custom",
    path: ["source"],
    message: "Upload for either a page or a site-wide section, not both",
  })
}

const getPresignedPutUrlBaseSchema = z.object({
  siteId: z.number().min(1),
  tags: z
    .array(
      z.object({
        key: z.string(),
        value: z.string(),
      }),
    )
    .optional(),
  resourceId: z
    .string()
    .min(1, { error: "Resource ID must not be empty" })
    .optional(),
  source: siteWideAssetSourceSchema.optional(),
  fileSize: fileSizeSchema,
  fileName: fileNameSchema,
})

export const getPresignedPutUrlSchema = getPresignedPutUrlBaseSchema
  .superRefine(fileSizeRefine)
  .superRefine(assetLinkTargetRefine)

// Subset of getPresignedPutUrlSchema for client-side pre-upload validation
// (previewing fileName/fileSize errors before the mutation fires). Picked from
// the same unrefined base so field shapes can't drift from the full schema,
// and doesn't require siteId/resourceId, which the size/name check never uses.
export const fileNameAndSizeSchema = getPresignedPutUrlBaseSchema
  .pick({ fileName: true, fileSize: true })
  .superRefine(fileSizeRefine)

const uploadSvgBaseSchema = z.object({
  siteId: z.number().min(1),
  fileName: z
    .string()
    .refine(fileNameStartingCharRefine, {
      error: fileNameStartingCharMessage,
    })
    .refine((s) => s.toLowerCase().endsWith(".svg"), {
      error: "Only .svg files are allowed",
    })
    .max(255),
  // z.string().max() counts UTF-16 code units (JS string length), not bytes.
  // Multi-byte characters can exceed the intended byte budget, but the difference
  // is bounded: worst case is 3× (4-byte UTF-8 chars are 2 code units). Acceptable
  // as a rough upper bound; use Buffer.byteLength for an exact byte check if needed.
  content: z.string().max(MAX_SVG_FILE_SIZE_BYTES, {
    error: `SVG file size must not exceed ${MAX_SVG_FILE_SIZE_BYTES / 1_000_000} MB`,
  }),
  resourceId: z
    .string()
    .min(1, { error: "Resource ID must not be empty" })
    .optional(),
  source: siteWideAssetSourceSchema.optional(),
  tags: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
})

export const uploadSvgSchema = uploadSvgBaseSchema.superRefine(
  assetLinkTargetRefine,
)

export const getPresignedGetUrlSchema = z.object({
  siteId: z.number().min(1),
  fileKey: z.string({
    error: "Missing file key",
  }),
})

// Upper bound on how many asset URLs a single admin deleteAssetsByUrl call
// may target. Each URL fans out to paid S3 tagging calls, so an uncapped
// array lets one caller drive an unbounded number of S3 operations across
// every site.
export const MAX_DELETE_ASSET_URLS = 50

export const deleteAssetsByUrlSchema = z.object({
  urls: z
    .array(
      z.string({
        error: "Missing asset URL",
      }),
    )
    .min(1, { error: "Enter at least one asset URL" })
    .max(MAX_DELETE_ASSET_URLS, {
      error: `You can only delete up to ${MAX_DELETE_ASSET_URLS} assets at a time`,
    }),
})

export const getPresignedPutUrlForBakeSchema = z.object({
  siteId: z.number().min(1),
  resourceId: z.string(),
  src: z.string({
    error: "Missing image source",
  }),
  // The true original's key — used only to derive the baked file's leaf name so
  // it keeps the uploader's filename (e.g. "beach-photo-<uuid>.png").
  originalKey: z
    .string({
      error: "Missing original image key",
    })
    .max(1024, { error: "Original image key must be at most 1024 characters" }),
  ext: z.enum(BAKEABLE_EXTENSIONS, {
    error: "Unsupported image format. Use jpeg, png, or webp.",
  }),
  // Baked objects are always images (ext is a BAKEABLE_EXTENSIONS value), so the
  // image size limit applies unconditionally here.
  fileSize: fileSizeSchema.max(MAX_IMG_FILE_SIZE_BYTES, {
    error: `File size must not exceed ${formatFileSizeLimit({ bytes: MAX_IMG_FILE_SIZE_BYTES })}`,
  }),
})

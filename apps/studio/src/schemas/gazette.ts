import { z } from "zod"
import { MAX_FILE_SIZE_BYTES } from "~/lib/fileUpload"
import { formatFileSizeLimit } from "~/utils/formatFileSizeLimit"

import { offsetPaginationSchema } from "./pagination"

export const createGazetteSchema = z.object({
  title: z
    .string()
    .min(1, { error: "Title is required" })
    .max(255, { error: "Title should be shorter than 255 characters" }),
  category: z.string().min(1, { error: "Category is required" }),
  subcategory: z.string().min(1, { error: "Subcategory is required" }),
  // NOTE: Not required for advertisements
  notificationNumber: z.string().optional(),
  publishDate: z.date({ error: "Date of publication is required" }),
  publishTime: z.string().min(1, { error: "Time of publication is required" }),
  fileId: z
    .string()
    .min(1, { error: "File ID is required" })
    .regex(/^[_\-a-zA-Z0-9]+\.pdf$/, {
      error:
        "File ID must end in .pdf and consist of alphanumeric characters, underscores and hyphens",
    }),
})

export type CreateGazetteInput = z.infer<typeof createGazetteSchema>

const gazetteMetadataSchema = z.object({
  title: z.string().min(1).max(255),
  category: z.string().min(1),
  date: z
    .string()
    .regex(/^\d{2}\/\d{2}\/\d{4}$/, { error: "Date must be dd/MM/yyyy" }),
  description: z.string().optional(),
  tagged: z.array(z.string()).min(1),
  scheduledAt: z.date(),
})

export const gazetteListSchema = z
  .object({
    siteId: z.number().min(1),
    collectionId: z.number().min(1),
  })
  .extend(offsetPaginationSchema.shape)

export const createGazetteServerSchema = gazetteMetadataSchema.extend({
  siteId: z.number().min(1),
  collectionId: z.number().min(1),
  permalink: z.string().min(1),
  // The S3 key produced by the client-side presigned upload.
  ref: z.string().min(1),
})

export const updateGazetteServerSchema = gazetteMetadataSchema.extend({
  siteId: z.number().min(1),
  gazetteId: z.number().min(1),
  // Exactly one of `newRef` (a fresh upload) or `desiredFileName` (rename the
  // existing file) is meaningful per call. If both are absent, the existing
  // ref is kept as-is.
  newRef: z.string().min(1).optional(),
  desiredFileName: z
    .string()
    .min(1)
    .regex(/^[_\-a-zA-Z0-9]+\.pdf$/)
    .optional(),
})

export const cancelScheduledPublishSchema = z.object({
  siteId: z.number().min(1),
  gazetteId: z.number().min(1),
})

export const deleteGazetteSchema = z.object({
  siteId: z.number().min(1),
  gazetteId: z.number().min(1),
})

export const getPresignedGetUrlSchema = z.object({
  siteId: z.number().min(1),
  fileKey: z
    .string()
    .min(1)
    // Defence-in-depth against path-traversal-style fileKeys (e.g.
    // "/SITE_ID/x.pdf" or "../y.pdf"). S3 keys for gazettes are always relative
    // and have no path traversal segments.
    .refine((s) => !s.startsWith("/") && !s.split("/").includes(".."), {
      error: "Invalid fileKey",
    }),
})

export const getPresignedPutUrlSchema = z.object({
  siteId: z.number().min(1),
  tags: z
    .array(
      z.object({
        key: z.string(),
        value: z.string(),
      }),
    )
    .optional(),
  resourceId: z.string().min(1, { error: "Select a gazette collection" }),
  gazetteId: z.string().min(1, { error: "Select a gazette" }).optional(),
  year: z.number().min(1000).max(9999),
  category: z.string().trim().min(1),
  subcategory: z.string().trim().min(1),
  // S3 uses the subcategory label, while the gazette record stores its tag ID.
  subcategoryId: z.string().optional(),
  notificationNumber: createGazetteSchema.shape.notificationNumber,
  fileSize: z
    .number({ error: "Missing file size" })
    .int()
    .min(1, { error: "File size must be greater than 0 bytes" })
    .max(MAX_FILE_SIZE_BYTES, {
      error: `File size must not exceed ${formatFileSizeLimit({ bytes: MAX_FILE_SIZE_BYTES })}`,
    }),
  fileName: z
    .string({
      error: "Missing file name",
    })
    .refine((s) => /^[a-zA-Z0-9-_]/.test(s), {
      error:
        "File name must start with a letter, number, hyphen, or underscore",
    })
    .refine((fileName) => fileName.trim().toLowerCase().endsWith(".pdf"), {
      error: "Only PDF files are allowed.",
    }),
})

/**
 * This type file is used by prisma-json-types-generator to generate typecasts for
 * Json columns in the database to use in the applications.
 * This is further used by the `kysely` and `kysely-prisma` libraries to generate
 * types for the query builder.
 */

import type {
  ImageAdjustment as _ImageAdjustment,
  IsomerPageSchemaType as _IsomerPageSchemaType,
  IsomerSchema as _IsomerSchema,
  IsomerSiteConfigProps as _IsomerSiteConfigProps,
  IsomerSiteThemeProps as _IsomerSiteThemeProps,
  IsomerSiteWideComponentsProps as _IsomerSiteWideComponentsProps,
} from "@opengovsg/isomer-components"
import type { Tagged } from "type-fest"

declare global {
  // oxlint-disable-next-line @typescript-eslint/no-namespace
  namespace PrismaJson {
    // TODO: Rename all with XXXYYYJson instead of XXXJsonYYY
    type SiteJsonConfig = Tagged<_IsomerSiteConfigProps, "JSONB">
    type SiteThemeJson = Tagged<_IsomerSiteThemeProps, "JSONB">
    type BlobJsonContent = Tagged<_IsomerSchema, "JSONB">
    type SitemapThumbnailAdjustment = Tagged<_ImageAdjustment, "JSONB">
    type SitemapFirstImage = Tagged<
      { src: string | null; alt: string | null },
      "JSONB"
    >
    type NavbarJsonContent = Tagged<
      _IsomerSiteWideComponentsProps["navbar"],
      "JSONB"
    >
    type FooterJsonContent = Tagged<
      _IsomerSiteWideComponentsProps["footerItems"],
      "JSONB"
    >
    interface CreateLogEvent {
      before: null
      after: Record<string, unknown>
    }
    interface DeleteLogEvent {
      before: Record<string, unknown>
      after: null
    }
    interface FullLogEvent {
      before: Record<string, unknown>
      after: Record<string, unknown>
    }
    interface PublishLogEvent {
      before: Record<string, unknown> | null
      after: Record<string, unknown> | null
    }
    type AuditLogDeltaJsonContent =
      | FullLogEvent
      | CreateLogEvent
      | DeleteLogEvent
      | PublishLogEvent
  }
}

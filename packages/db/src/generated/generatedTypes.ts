import type { ColumnType, GeneratedAlways } from "kysely"
export type Generated<T> =
  T extends ColumnType<infer S, infer I, infer U>
    ? ColumnType<S, I | undefined, U>
    : ColumnType<T, T | undefined, T>
export type Timestamp = ColumnType<Date, Date | string, Date | string>

import type {
  ResourceState,
  ScheduledAction,
  ResourceType,
  RoleType,
  IsomerAdminRole,
  AuditLogEvent,
  BuildStatusType,
  AuditLogExportReportType,
  AuditLogExportStatus,
  AssetStatus,
  AssetLinkSource,
} from "./generatedEnums"

export interface Asset {
  id: GeneratedAlways<string>
  siteId: number
  s3Key: string
  uploadedBy: string | null
  status: Generated<AssetStatus>
  unreferencedAt: Timestamp | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface AssetLink {
  id: GeneratedAlways<string>
  assetId: string
  resourceId: string | null
  source: AssetLinkSource
  usedInDraft: Generated<boolean>
  usedInPublished: Generated<boolean>
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface AuditLog {
  id: GeneratedAlways<string>
  userId: string
  siteId: number | null
  eventType: AuditLogEvent
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
  metadata: unknown
  /**
   * @kyselyType(PrismaJson.AuditLogDeltaJsonContent)
   * [AuditLogDeltaJsonContent]
   */
  delta: PrismaJson.AuditLogDeltaJsonContent
  ipAddress: string | null
}
export interface AuditLogExportBatch {
  id: string
  emailedAt: Timestamp | null
  emailAttempts: Generated<number>
  createdAt: Generated<Timestamp>
}
export interface AuditLogExportRequest {
  auditLogDateRange: string
  id: GeneratedAlways<string>
  siteId: number
  userId: string
  reportType: AuditLogExportReportType
  status: Generated<AuditLogExportStatus>
  attempts: Generated<number>
  errorMessage: string | null
  objectKey: string | null
  completedAt: Timestamp | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
  batchId: string | null
}
export interface Blob {
  id: GeneratedAlways<string>
  /**
   * @kyselyType(PrismaJson.BlobJsonContent)
   * [BlobJsonContent]
   */
  content: PrismaJson.BlobJsonContent
  sitemapSummary: string | null
  sitemapThumbnail: string | null
  sitemapThumbnailImageFit: string | null
  /**
   * @kyselyType(PrismaJson.SitemapThumbnailAdjustment)
   * [SitemapThumbnailAdjustment]
   */
  sitemapThumbnailAdjustment: PrismaJson.SitemapThumbnailAdjustment | null
  sitemapCategory: string | null
  sitemapDate: string | null
  /**
   * @kyselyType(PrismaJson.SitemapFirstImage)
   * [SitemapFirstImage]
   */
  sitemapFirstImage: PrismaJson.SitemapFirstImage | null
  sitemapTagged: string | null
  sitemapDateTagged: string | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface CodeBuildJobs {
  id: GeneratedAlways<string>
  buildId: string
  siteId: number
  userId: string
  status: Generated<BuildStatusType>
  resourceId: string | null
  startedAt: Generated<Timestamp>
  emailSent: Generated<boolean>
  isScheduled: Generated<boolean>
  supersededByBuildId: string | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface Footer {
  id: GeneratedAlways<number>
  siteId: number
  /**
   * @kyselyType(PrismaJson.FooterJsonContent)
   * [FooterJsonContent]
   */
  content: PrismaJson.FooterJsonContent
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface IsomerAdmin {
  id: GeneratedAlways<string>
  userId: string
  role: IsomerAdminRole
  expiry: Timestamp | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface Navbar {
  id: GeneratedAlways<number>
  siteId: number
  /**
   * @kyselyType(PrismaJson.NavbarJsonContent)
   * [NavbarJsonContent]
   */
  content: PrismaJson.NavbarJsonContent
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface PushDocumentJob {
  id: GeneratedAlways<string>
  resourceId: string
  scheduledAt: Timestamp
  scheduledBy: string
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface RateLimiterFlexible {
  key: string
  points: number
  expire: Timestamp | null
}
export interface Redirect {
  id: GeneratedAlways<string>
  siteId: number
  source: string
  destination: string
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
  deletedAt: Timestamp | null
}
export interface Resource {
  id: GeneratedAlways<string>
  title: string
  permalink: string
  siteId: number
  parentId: string | null
  publishedVersionId: string | null
  draftBlobId: string | null
  state: Generated<ResourceState | null>
  type: ResourceType
  scheduledAt: Timestamp | null
  scheduledBy: string | null
  scheduledAction: ScheduledAction | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface ResourcePermission {
  id: GeneratedAlways<string>
  userId: string
  siteId: number
  resourceId: string | null
  role: RoleType
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
  deletedAt: Timestamp | null
}
export interface Site {
  id: GeneratedAlways<number>
  name: string
  /**
   * @kyselyType(PrismaJson.SiteJsonConfig)
   * [SiteJsonConfig]
   */
  config: PrismaJson.SiteJsonConfig
  /**
   * @kyselyType(PrismaJson.SiteThemeJson)
   * [SiteThemeJson]
   */
  theme: PrismaJson.SiteThemeJson | null
  codeBuildId: string | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface User {
  id: string
  name: string
  email: string
  phone: string
  singpassUuid: string | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
  deletedAt: Timestamp | null
  lastLoginAt: Timestamp | null
}
export interface VerificationToken {
  identifier: string
  token: string
  attempts: Generated<number>
  expires: Timestamp
}
export interface Version {
  id: GeneratedAlways<string>
  versionNum: number
  resourceId: string
  blobId: string
  publishedAt: Generated<Timestamp>
  publishedBy: string
  updatedAt: Generated<Timestamp>
}
export interface Whitelist {
  id: GeneratedAlways<number>
  email: string
  expiry: Timestamp | null
  createdAt: Generated<Timestamp>
  updatedAt: Generated<Timestamp>
}
export interface DB {
  Asset: Asset
  AssetLink: AssetLink
  AuditLog: AuditLog
  AuditLogExportBatch: AuditLogExportBatch
  AuditLogExportRequest: AuditLogExportRequest
  Blob: Blob
  CodeBuildJobs: CodeBuildJobs
  Footer: Footer
  IsomerAdmin: IsomerAdmin
  Navbar: Navbar
  PushDocumentJob: PushDocumentJob
  RateLimiterFlexible: RateLimiterFlexible
  Redirect: Redirect
  Resource: Resource
  ResourcePermission: ResourcePermission
  Site: Site
  User: User
  VerificationToken: VerificationToken
  Version: Version
  Whitelist: Whitelist
}

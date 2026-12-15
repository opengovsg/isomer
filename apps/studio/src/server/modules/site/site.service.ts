import type {
  IsomerComponent,
  IsomerSiteConfigProps,
  TableOfContentsDisplay,
} from "@opengovsg/isomer-components"
import type { Notification } from "~/schemas/site"
import {
  DEFAULT_TABLE_OF_CONTENTS_DISPLAY,
  getAskgovIdFromString,
} from "@opengovsg/isomer-components"
import { TRPCError } from "@trpc/server"
import { SEARCH_PAGE_PERMALINK } from "~/constants/sitemap"
import { ResourceState, ResourceType } from "~/server/modules/database"
import {
  getTableOfContentsEntries,
  MIN_TABLE_OF_CONTENTS_ENTRIES,
  TABLE_OF_CONTENTS_LAYOUTS,
} from "~/utils/tableOfContents"

import type {
  DB,
  Resource,
  SafeKysely,
  Transaction,
  Version,
} from "../database"
import type { UserPermissionsProps } from "../permissions/permissions.type"
import { logConfigEvent } from "../audit/audit.service"
import { AuditLogEvent, db, jsonb, RoleType, sql } from "../database"
import {
  definePermissionsForSite,
  isActiveIsomerAdmin,
} from "../permissions/permissions.service"
import {
  FOOTER,
  NAVBAR_CONTENT,
  PAGE_BLOB,
  SEARCH_PAGE_BLOB,
} from "./constants"

export const validateUserPermissionsForSite = async ({
  siteId,
  userId,
  action,
}: Omit<UserPermissionsProps, "resourceId">) => {
  const perms = await definePermissionsForSite({
    siteId,
    userId,
  })

  // TODO: create should check against the current resource id
  if (perms.cannot(action, "Site")) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have sufficient permissions to perform this action",
    })
  }
}

// Every site the given user may Admin: every site if they're an active
// Isomer Admin (implicit Admin on all sites, mirroring `siteRouter.list`),
// otherwise only sites where they hold an explicit Admin `ResourcePermission`.
// Resolved server-side (never trusted from client input) so cross-site
// actions — e.g. the "all sites I have Admin access to" audit-log export
// scope — can't be pointed at a site the caller doesn't actually administer.
export const getAdminSiteIds = async (userId: string): Promise<number[]> => {
  const isIsomerAdmin = await isActiveIsomerAdmin(userId)
  if (isIsomerAdmin) {
    const sites = await db
      .selectFrom("Site")
      .select("id")
      .orderBy("id", "asc")
      .execute()
    return sites.map((site) => site.id)
  }

  const sites = await db
    .selectFrom("Site")
    .innerJoin("ResourcePermission", "Site.id", "ResourcePermission.siteId")
    .where("ResourcePermission.deletedAt", "is", null)
    .where("ResourcePermission.resourceId", "is", null)
    .where("ResourcePermission.userId", "=", userId)
    .where("ResourcePermission.role", "=", RoleType.Admin)
    .select("Site.id")
    .orderBy("Site.id", "asc")
    .execute()
  return sites.map((site) => site.id)
}

type SiteSearchConfig = IsomerSiteConfigProps["search"]

const EGAZETTE_ALGOLIA_SEARCH_TYPE = "egazette-algolia"
const SEARCHSG_SEARCH_TYPE = "searchSG"

export const normalizeAskgovConfig = (
  config: IsomerSiteConfigProps,
): IsomerSiteConfigProps => {
  if (!config.askgov) return config

  const agencyId = getAskgovIdFromString(config.askgov["data-agency"])

  if (agencyId === null) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid AskGov ID or URL",
    })
  }

  return {
    ...config,
    askgov: {
      ...config.askgov,
      "data-agency": agencyId,
    },
  }
}

/**
 * The `egazette-algolia` search variant carries Algolia connection details
 * (`appId`, `searchApiKey`, `indexName`) and a category taxonomy that may only
 * be provisioned by an Isomer admin via `setSiteConfigByAdmin`. A site admin
 * must not be able to add, remove, or tamper with this variant through
 * `updateSiteConfig` / `updateSiteIntegrations` (cf. the SearchSG `clientId`
 * protections in #2242).
 *
 * Returns the search config that should be persisted: when the site is already
 * on `egazette-algolia`, the DB value is preserved verbatim and the incoming
 * value is ignored; otherwise the incoming value is returned unchanged. Throws
 * a `BAD_REQUEST` when the caller attempts to switch the search type to or from
 * `egazette-algolia`.
 */
const resolveEgazetteAlgoliaSearchConfig = (
  existing: SiteSearchConfig,
  incoming: SiteSearchConfig,
): SiteSearchConfig => {
  const wasEgazetteAlgolia = existing?.type === EGAZETTE_ALGOLIA_SEARCH_TYPE
  const willBeEgazetteAlgolia = incoming?.type === EGAZETTE_ALGOLIA_SEARCH_TYPE

  if (wasEgazetteAlgolia !== willBeEgazetteAlgolia) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message:
        "Cannot change the eGazette Algolia search integration. Contact Isomer Support to update it.",
    })
  }

  // egazette-algolia is admin-managed; never trust site-admin input for it.
  return wasEgazetteAlgolia ? existing : incoming
}

/**
 * The SearchSG `clientId` identifies the site's SearchSG project and is
 * provisioned out of band, so it may only be set by an Isomer admin via
 * `setSiteConfigByAdmin` — the field is `readOnly` in the schema and the editor
 * renders the whole SearchSG control disabled. It must therefore always come
 * from the DB and never from the request: any valid UUID is accepted downstream
 * by `updateSearchSGConfig`, so honouring an incoming `clientId` would let a
 * site admin point this site at another agency's project and rename or restyle
 * it.
 *
 * Returns the search config to persist, with the `clientId` taken from the DB.
 * Throws a `BAD_REQUEST` when the caller tries to turn SearchSG on, since there
 * is no provisioned `clientId` to fall back on in that case.
 */
const resolveSearchSGSearchConfig = (
  existing: SiteSearchConfig,
  incoming: SiteSearchConfig,
): SiteSearchConfig => {
  if (incoming?.type !== SEARCHSG_SEARCH_TYPE) return incoming

  if (existing?.type !== SEARCHSG_SEARCH_TYPE) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message:
        "Cannot enable the SearchSG search integration. Contact Isomer Support to set it up.",
    })
  }

  return { ...incoming, clientId: existing.clientId }
}

/**
 * Single entry point for reconciling a site admin's search config against the
 * DB, covering both admin-managed variants. Every caller that persists a search
 * config from user input must go through this.
 */
export const resolveSearchConfig = (
  existing: SiteSearchConfig,
  incoming: SiteSearchConfig,
): SiteSearchConfig =>
  resolveSearchSGSearchConfig(
    existing,
    resolveEgazetteAlgoliaSearchConfig(existing, incoming),
  )

export const getSiteConfig = async (db: SafeKysely, siteId: number) => {
  const { config } = await db
    .selectFrom("Site")
    .where("id", "=", siteId)
    .select("Site.config")
    .executeTakeFirstOrThrow()

  return config
}

export const getSiteTheme = async (siteId: number) => {
  const { theme } = await db
    .selectFrom("Site")
    .where("id", "=", siteId)
    .select("Site.theme")
    .executeTakeFirstOrThrow()

  return theme
}
export const getSiteNameAndCodeBuildId = async (siteId: number) => {
  const site = await db
    .selectFrom("Site")
    .where("id", "=", siteId)
    .select(["Site.codeBuildId", "Site.name", "Site.config"])
    .executeTakeFirstOrThrow()

  const siteConfig = site.config as { siteName?: string } | null

  return {
    codeBuildId: site.codeBuildId,
    name: siteConfig?.siteName || site.name,
  }
}

export const getNotification = async (
  siteId: number,
): Promise<Notification> => {
  const result = await db
    .selectFrom("Site")
    .select(({ ref }) =>
      ref("Site.config", "->").key("notification").as("notification"),
    )
    .where("id", "=", siteId)
    .executeTakeFirst()
  if (!result) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Site not found",
    })
  }

  // NOTE: Handle no notification case
  // We need to return an object because the json result
  // will default to `null` if the key doesn't exist
  const { notification } = result

  if (!notification) {
    return {}
  }

  if (notification.type === "antiscam") {
    return result
  }

  // NOTE: Handle old array format — add in the `prose` wrapper
  if (Array.isArray(notification.content)) {
    return {
      notification: {
        ...notification,
        content: {
          type: "prose",
          content: [
            {
              content: notification.content,
              type: "paragraph",
              attrs: {
                dir: "ltr",
              },
            },
          ],
        },
      },
    }
  }

  return result
}

type SetSiteNotificationParams = Notification & {
  siteId: number
  userId: string
}

export const setSiteNotification = async ({
  siteId,
  userId,
  notification,
}: SetSiteNotificationParams) => {
  return await db.transaction().execute(async (tx) => {
    const oldSite = await tx
      .selectFrom("Site")
      .where("id", "=", siteId)
      .selectAll()
      .executeTakeFirst()

    if (!oldSite) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "The site could not be found",
      })
    }

    const newSite = await tx
      .updateTable("Site")
      .set((eb) => ({
        config: notification
          ? // @ts-expect-error JSON concat operator replaces the entire notification object if it exists, but Kysely does not have types for this.
            eb("Site.config", "||", jsonb({ notification }))
          : // @ts-expect-error JSON remove operator replaces the entire notification object if it exists, but Kysely does not have types for this.
            eb("Site.config", "-", "notification"),
      }))
      .where("id", "=", siteId)
      .returningAll()
      .executeTakeFirst()

    if (!newSite) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to update site configuration",
      })
    }

    await logConfigEvent(tx, {
      siteId,
      eventType: AuditLogEvent.SiteConfigUpdate,
      delta: {
        before: oldSite,
        after: newSite,
      },
      by: { id: userId },
    })

    return newSite
  })
}

interface CreateSiteProps {
  siteName: string
  userId: Version["publishedBy"]
}
interface CreateResourceProps {
  tx: Transaction<DB>
  siteId: Resource["siteId"]
  userId: Version["publishedBy"]
}

export const createSite = async ({ siteName, userId }: CreateSiteProps) => {
  const createSiteRecord = async (tx: Transaction<DB>): Promise<number> => {
    const { id: siteId } = await tx
      .insertInto("Site")
      .values({
        name: siteName,
        theme: jsonb({
          colors: {
            brand: {
              canvas: {
                alt: "#bfcfd7",
                default: "#e6ecef",
                inverse: "#00405f",
                backdrop: "#80a0af",
              },
              interaction: {
                hover: "#002e44",
                default: "#00405f",
                pressed: "#00283b",
              },
            },
          },
        }),
        config: jsonb({
          theme: "isomer-next",
          siteName,
          url: "https://www.isomer.gov.sg",
          logoUrl: "https://www.isomer.gov.sg/images/isomer-logo.svg",
          search: undefined,
          isGovernment: true,
        }),
      })
      .onConflict((oc) =>
        oc
          .column("name")
          .doUpdateSet((eb) => ({ name: eb.ref("excluded.name") })),
      )
      .returning("id")
      .executeTakeFirstOrThrow()

    return siteId
  }

  const createFooter = async (tx: Transaction<DB>, siteId: number) => {
    await tx
      .insertInto("Footer")
      .values({
        siteId,
        content: jsonb(FOOTER),
      })
      .onConflict((oc) =>
        oc
          .column("siteId")
          .doUpdateSet((eb) => ({ siteId: eb.ref("excluded.siteId") })),
      )
      .execute()
  }

  const createNavbar = async (tx: Transaction<DB>, siteId: number) => {
    await tx
      .insertInto("Navbar")
      .values({
        siteId,
        content: jsonb(NAVBAR_CONTENT),
      })
      .onConflict((oc) =>
        oc
          .column("siteId")
          .doUpdateSet((eb) => ({ siteId: eb.ref("excluded.siteId") })),
      )
      .execute()
  }

  const createRootPage = async ({
    tx,
    siteId,
    userId,
  }: CreateResourceProps) => {
    const { id: blobId } = await tx
      .insertInto("Blob")
      .values({ content: jsonb(PAGE_BLOB) })
      .returning("id")
      .executeTakeFirstOrThrow()

    const { id: resourceId } = await tx
      .insertInto("Resource")
      .values({
        permalink: "",
        siteId,
        type: ResourceType.RootPage,
        state: ResourceState.Published,
        title: "Home",
      })
      .onConflict((oc) =>
        oc.column("draftBlobId").doUpdateSet((eb) => ({
          draftBlobId: eb.ref("excluded.draftBlobId"),
        })),
      )
      .returning("id")
      .executeTakeFirstOrThrow()

    const { id: versionId } = await tx
      .insertInto("Version")
      .values({
        resourceId,
        blobId,
        publishedBy: userId,
        versionNum: 1,
      })
      .returning("id")
      .executeTakeFirstOrThrow()

    await tx
      .updateTable("Resource")
      .set({
        draftBlobId: null,
        publishedVersionId: versionId,
        state: ResourceState.Published,
      })
      .where("id", "=", resourceId)
      .executeTakeFirstOrThrow()
  }

  const createSearchPage = async ({
    tx,
    siteId,
    userId,
  }: CreateResourceProps) => {
    const { id: blobId } = await tx
      .insertInto("Blob")
      .values({ content: jsonb(SEARCH_PAGE_BLOB) })
      .returning("id")
      .executeTakeFirstOrThrow()

    const { id: resourceId } = await tx
      .insertInto("Resource")
      .values({
        draftBlobId: String(blobId),
        permalink: SEARCH_PAGE_PERMALINK,
        siteId,
        type: ResourceType.Page,
        title: "Search",
      })
      .onConflict((oc) =>
        oc.column("draftBlobId").doUpdateSet((eb) => ({
          draftBlobId: eb.ref("excluded.draftBlobId"),
        })),
      )
      .returning("id")
      .executeTakeFirstOrThrow()

    const { id: versionId } = await tx
      .insertInto("Version")
      .values({
        resourceId,
        blobId,
        publishedBy: userId,
        versionNum: 1,
      })
      .returning("id")
      .executeTakeFirstOrThrow()

    await tx
      .updateTable("Resource")
      .set({
        draftBlobId: null,
        publishedVersionId: versionId,
        state: ResourceState.Published,
      })
      .where("id", "=", resourceId)
      .executeTakeFirstOrThrow()
  }

  const siteId = await db.transaction().execute(async (tx) => {
    const siteId = await createSiteRecord(tx)
    await createFooter(tx, siteId)
    await createNavbar(tx, siteId)
    await createRootPage({ tx, siteId, userId })
    await createSearchPage({ tx, siteId, userId })
    return siteId
  })

  return { siteId, siteName }
}

// Blocks that can add an entry to the table of contents (see
// getTableOfContents); every other block is left out of the query.
const TABLE_OF_CONTENTS_BLOCK_TYPES = [
  "prose",
  "infocards",
  "infocols",
  "infopic",
  "keystatistics",
  "steps",
]

export interface TableOfContentsPage {
  id: string
  title: string
  // Characters across all entries: a stand-in for how wide the links are,
  // used to pick the typical page and the one least likely to fit a row.
  entriesLength: number
}

// Published Content, Index and Database pages that show a table of contents,
// shortest entries first. Only headings and block titles are read from each
// page, never whole blobs.
export const getTableOfContentsPages = async (
  siteId: number,
): Promise<TableOfContentsPage[]> => {
  const rows = await db
    .selectFrom("Resource")
    .innerJoin("Version", "Version.id", "Resource.publishedVersionId")
    .innerJoin("Blob", "Blob.id", "Version.blobId")
    .where("Resource.siteId", "=", siteId)
    .where(
      sql<string>`"Blob".content ->> 'layout'`,
      "in",
      TABLE_OF_CONTENTS_LAYOUTS,
    )
    .select([
      "Resource.id",
      "Resource.title",
      // Each block cut down to what getTableOfContents reads: a prose block's
      // level 2 headings, or another block's type and title.
      sql<IsomerComponent[]>`(
        SELECT COALESCE(
          jsonb_agg(
            CASE
              WHEN block ->> 'type' = 'prose' THEN jsonb_build_object(
                'type', 'prose',
                'content', jsonb_path_query_array(
                  block,
                  '$.content[*] ? (@.type == "heading" && @.attrs.level == 2)'
                )
              )
              ELSE jsonb_build_object(
                'type', block -> 'type',
                'title', block -> 'title'
              )
            END
            ORDER BY position
          ),
          '[]'::jsonb
        )
        FROM jsonb_array_elements(
          CASE
            WHEN jsonb_typeof("Blob".content -> 'content') = 'array'
            THEN "Blob".content -> 'content'
            ELSE '[]'::jsonb
          END
        ) WITH ORDINALITY AS blocks(block, position)
        WHERE block ->> 'type' IN (${sql.join(TABLE_OF_CONTENTS_BLOCK_TYPES)})
      )`.as("blocks"),
    ])
    .execute()

  return rows
    .map(({ id, title, blocks }) => {
      const entries = getTableOfContentsEntries(blocks)
      return {
        id,
        title,
        entryCount: entries.length,
        entriesLength: entries.reduce(
          (total, { content }) => total + content.length,
          0,
        ),
      }
    })
    .filter(({ entryCount }) => entryCount >= MIN_TABLE_OF_CONTENTS_ENTRIES)
    .map(({ id, title, entriesLength }) => ({ id, title, entriesLength }))
    .sort((a, b) => a.entriesLength - b.entriesLength)
}

export const getTableOfContentsSettings = async (siteId: number) => {
  const [config, pages] = await Promise.all([
    getSiteConfig(db, siteId),
    getTableOfContentsPages(siteId),
  ])

  return {
    display:
      config.tableOfContents?.display ?? DEFAULT_TABLE_OF_CONTENTS_DISPLAY,
    pageCount: pages.length,
    // The middle page by entry length is the site's typical page; the last
    // is the one least likely to fit in a row. Null when no published page
    // has a table of contents, so the preview falls back to a sample page.
    typicalPage: pages[Math.floor((pages.length - 1) / 2)] ?? null,
    longestPage: pages.at(-1) ?? null,
  }
}

interface SetSiteTableOfContentsParams {
  siteId: number
  userId: string
  display: TableOfContentsDisplay
}

export const setSiteTableOfContents = async ({
  siteId,
  userId,
  display,
}: SetSiteTableOfContentsParams) => {
  return await db.transaction().execute(async (tx) => {
    const oldSite = await tx
      .selectFrom("Site")
      .where("id", "=", siteId)
      .selectAll()
      .executeTakeFirst()

    if (!oldSite) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "The site could not be found",
      })
    }

    const newSite = await tx
      .updateTable("Site")
      .set((eb) => ({
        // JSON concat replaces the whole tableOfContents object if it exists.
        config: eb(
          "Site.config",
          "||",
          // @ts-expect-error Kysely has no types for the JSON concat operator.
          jsonb({ tableOfContents: { display } }),
        ),
      }))
      .where("id", "=", siteId)
      .returningAll()
      .executeTakeFirst()

    if (!newSite) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to update site configuration",
      })
    }

    await logConfigEvent(tx, {
      siteId,
      eventType: AuditLogEvent.SiteConfigUpdate,
      delta: {
        before: oldSite,
        after: newSite,
      },
      by: { id: userId },
    })

    return newSite
  })
}

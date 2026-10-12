import type { UnwrapTagged } from "type-fest"
import type { CodeBuildJobs } from "~prisma/generated/prisma/client"
import { nanoid } from "nanoid"
import { INDEX_PAGE_PERMALINK } from "src/constants/sitemap"
import { MOCK_STORY_DATE } from "tests/msw/constants"
import { buildIdFromArn } from "~/schemas/webhook"
import {
  IsomerAdminRole,
  ResourceState,
  ResourceType,
  RoleType,
  ScheduledAction,
} from "~prisma/generated/generatedEnums"
import { db, jsonb } from "~server/db"

interface SetupPermissionsProps {
  userId?: string
  siteId: number
  isDeleted?: boolean
  role: (typeof RoleType)[keyof typeof RoleType]
  useCurrentTime?: boolean
}

const setupPermissions = async ({
  userId,
  siteId,
  role,
  isDeleted = false,
  useCurrentTime = false,
}: SetupPermissionsProps) => {
  if (!userId) throw new Error("userId is a required field")

  const time = useCurrentTime ? new Date() : MOCK_STORY_DATE
  return await db
    .insertInto("ResourcePermission")
    .values({
      userId: String(userId),
      siteId,
      role,
      resourceId: null,
      deletedAt: isDeleted ? time : null,
      createdAt: time,
      updatedAt: time,
    })
    .returningAll()
    .executeTakeFirstOrThrow()
}

export const setupPublisherPermissions = async (
  props: Omit<SetupPermissionsProps, "role">,
) => {
  return await setupPermissions({ ...props, role: RoleType.Publisher })
}

export const setupEditorPermissions = async (
  props: Omit<SetupPermissionsProps, "role">,
) => {
  return await setupPermissions({ ...props, role: RoleType.Editor })
}

export const setupAdminPermissions = async (
  props: Omit<SetupPermissionsProps, "role">,
) => {
  return await setupPermissions({ ...props, role: RoleType.Admin })
}

export const setupSite = async (siteId?: number, fetch?: boolean) => {
  if (siteId !== undefined && fetch) {
    return db.transaction().execute(async (tx) => {
      const site = await tx
        .selectFrom("Site")
        .where("id", "=", siteId)
        .selectAll()
        .executeTakeFirstOrThrow()

      const navbar = await tx
        .selectFrom("Navbar")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      const footer = await tx
        .selectFrom("Footer")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()

      return { site, navbar, footer }
    })
  }

  const name = `Ministry of Testing and Development ${nanoid()}`
  return await db.transaction().execute(async (tx) => {
    const site = await tx
      .insertInto("Site")
      .values({
        name,
        config: jsonb({
          theme: "isomer-next",
          logoUrl: "",
          siteName: name,
          isGovernment: true,
          url: "",
        }),
        // @ts-expect-error id is GeneratedAlways but we override it for tests
        id: siteId,
        codeBuildId: null,
        theme: null,
      })
      .returningAll()
      .executeTakeFirstOrThrow()

    // Insert navbar
    const navbar = await tx
      .insertInto("Navbar")
      .values({
        content: jsonb({
          items: [
            {
              url: "/item-one",
              name: "Expandable nav item",
              items: [
                {
                  url: "/item-one/pa-network-one",
                  name: "PA's network one",
                  description:
                    "Click here and brace yourself for mild disappointment.",
                },
                {
                  url: "/item-one/pa-network-two",
                  name: "PA's network two",
                  description:
                    "Click here and brace yourself for mild disappointment.",
                },
                {
                  url: "/item-one/pa-network-three",
                  name: "PA's network three",
                },
                {
                  url: "/item-one/pa-network-four",
                  name: "PA's network four",
                  description:
                    "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                },
                {
                  url: "/item-one/pa-network-five",
                  name: "PA's network five",
                  description:
                    "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                },
                {
                  url: "/item-one/pa-network-six",
                  name: "PA's network six",
                  description:
                    "Click here and brace yourself for mild disappointment.",
                },
              ],
            },
          ],
        }),
        siteId: site.id,
      })
      .returningAll()
      .executeTakeFirstOrThrow()

    // // Insert footer
    const footer = await tx
      .insertInto("Footer")
      .values({
        content: jsonb({
          siteNavItems: [
            { url: "/about", title: "About us" },
            { url: "/partners", title: "Our partners" },
            { url: "/grants-and-programmes", title: "Grants and programmes" },
            { url: "/contact-us", title: "Contact us" },
            { url: "/something-else", title: "Something else" },
            { url: "/resources", title: "Resources" },
          ],
          contactUsLink: "/contact-us",
          termsOfUseLink: "/terms-of-use",
          feedbackFormLink: "https://www.form.gov.sg",
          privacyStatementLink: "/privacy",
        }),
        siteId: site.id,
      })
      .returningAll()
      .executeTakeFirstOrThrow()

    return { site, navbar, footer }
  })
}

export const setupBlob = async (blobId?: string) => {
  if (blobId !== undefined) {
    return db
      .selectFrom("Blob")
      .where("id", "=", blobId)
      .selectAll()
      .executeTakeFirstOrThrow()
  }
  return db
    .insertInto("Blob")
    .values({
      content: jsonb({
        page: {
          contentPageHeader: { summary: "This is the page summary" },
        },
        layout: "content",
        content: [
          {
            type: "prose",
            content: [
              {
                type: "paragraph",
                content: [{ text: "Test block", type: "text" }],
              },
            ],
          },
          {
            type: "callout",
            content: {
              type: "prose",
              content: [
                {
                  type: "paragraph",
                  content: [{ text: "Test Callout content", type: "text" }],
                },
              ],
            },
          },
        ],
        version: "0.1.0",
      }),
    })
    .returningAll()
    .executeTakeFirstOrThrow()
}

const getFallbackTitle = (resourceType: ResourceType) => {
  switch (resourceType) {
    case ResourceType.RootPage:
      return "Home"
    case ResourceType.CollectionPage:
      return "test collection page"
    case ResourceType.IndexPage:
      return "test index page"
    default:
      return "test page"
  }
}

const getFallbackPermalink = (resourceType: ResourceType) => {
  switch (resourceType) {
    case ResourceType.RootPage:
      return ""
    case ResourceType.CollectionPage:
      return "test-collection-page"
    case ResourceType.IndexPage:
      return INDEX_PAGE_PERMALINK
    default:
      return "test-page"
  }
}

interface SetupPageResourceProps {
  siteId?: number
  blobId?: string
  resourceType: ResourceType
  state?: ResourceState
  userId?: string
  permalink?: string
  parentId?: string | null
  title?: string
  scheduledAt?: Date | null
  scheduledBy?: string | null
  // Defaults to Publish when scheduledAt is set, matching the assumption the
  // pre-scheduledAction migration backfill made. Most callers scheduling a
  // page mean "scheduled to publish" unless they say otherwise.
  scheduledAction?: ScheduledAction | null
  /** Set on INSERT; moddatetime only runs on UPDATE. */
  updatedAt?: Date
}

export const setupPageResource = async ({
  siteId: siteIdProp,
  blobId: blobIdProp,
  resourceType,
  state = ResourceState.Draft,
  userId,
  permalink,
  parentId,
  title,
  scheduledAt = null,
  scheduledBy = null,
  scheduledAction = scheduledAt ? ScheduledAction.Publish : null,
  updatedAt,
}: SetupPageResourceProps) => {
  const { site, navbar, footer } = await setupSite(siteIdProp, !!siteIdProp)
  const blob = await setupBlob(blobIdProp)

  let page = await db
    .insertInto("Resource")
    .values({
      title: title ?? getFallbackTitle(resourceType),
      permalink: permalink ?? getFallbackPermalink(resourceType),
      siteId: site.id,
      parentId,
      publishedVersionId: null,
      scheduledAt,
      scheduledBy,
      scheduledAction,
      draftBlobId: blob.id,
      type: resourceType,
      state,
      ...(updatedAt !== undefined ? { updatedAt } : {}),
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  if (state === ResourceState.Published && !userId) {
    throw new Error(
      "Precondition failed, we need a valid `userId` in order to publish",
    )
  }

  if (state === ResourceState.Published && userId) {
    const version = await db
      .insertInto("Version")
      .values({
        versionNum: 1,
        resourceId: page.id,
        blobId: blob.id,
        publishedBy: userId,
      })
      .returning("id")
      .executeTakeFirstOrThrow()

    page = await db
      .updateTable("Resource")
      .where("id", "=", page.id)
      .set({
        publishedVersionId: version.id,
        draftBlobId: null,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
  }

  return {
    site,
    navbar,
    footer,
    blob,
    page,
  }
}

export const setupFolder = async ({
  siteId: siteIdProp,
  permalink = "test-folder",
  parentId = null,
  title = "test folder",
  state = ResourceState.Draft,
}: {
  siteId?: number
  permalink?: string
  parentId?: string | null
  title?: string
  state?: ResourceState
} = {}) => {
  const { site, navbar, footer } = await setupSite(siteIdProp, !!siteIdProp)

  const folder = await db
    .insertInto("Resource")
    .values({
      permalink,
      siteId: site.id,
      parentId,
      title,
      draftBlobId: null,
      state,
      type: ResourceType.Folder,
      publishedVersionId: null,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  return {
    site,
    navbar,
    footer,
    folder,
  }
}

export const setupCollection = async ({
  siteId: siteIdProp,
  permalink = "test-collection",
  parentId = null,
  title = "test collection",
  state = ResourceState.Draft,
}: {
  siteId?: number
  permalink?: string
  parentId?: string | null
  title?: string
  state?: ResourceState
} = {}) => {
  const { site, navbar, footer } = await setupSite(siteIdProp, !!siteIdProp)

  const collection = await db
    .insertInto("Resource")
    .values({
      permalink,
      siteId: site.id,
      parentId,
      title,
      draftBlobId: null,
      state,
      type: ResourceType.Collection,
      publishedVersionId: null,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  return {
    site,
    navbar,
    footer,
    collection,
  }
}

export const collectionPageBlobContent = (
  tagged: string[] = [],
  dateTagged: { id: string; date: string; endDate?: string }[] = [],
): UnwrapTagged<PrismaJson.BlobJsonContent> => ({
  layout: "article",
  page: {
    date: "01/01/2026",
    category: "Feature Articles",
    articlePageHeader: {
      summary: "A concise summary of the main points regarding this article.",
    },
    tagged,
    dateTagged,
  },
  content: [],
  version: "0.1.0",
})

export const setupCollectionPage = async (
  args: Omit<SetupPageResourceProps, "resourceType" | "blobId"> & {
    tagged?: string[]
    dateTagged?: { id: string; date: string; endDate?: string }[]
  },
) => {
  const { tagged = [], dateTagged = [], ...rest } = args

  const blob = await db
    .insertInto("Blob")
    .values({
      content: jsonb(collectionPageBlobContent(tagged, dateTagged)),
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  const { page } = await setupPageResource({
    ...rest,
    resourceType: ResourceType.CollectionPage,
    blobId: blob.id,
  })

  return { page, blob }
}

export const setupCollectionLink = async ({
  siteId: siteIdProp,
  permalink = "test-collection-link",
  collectionId,
  title = "test collection link",
  state = ResourceState.Draft,
  userId,
}: {
  siteId?: number
  permalink?: string
  collectionId: string
  title?: string
  state?: ResourceState
  userId?: string
}) => {
  const { site, navbar, footer } = await setupSite(siteIdProp, !!siteIdProp)
  const blob = await setupBlob()

  let collectionLink = await db
    .insertInto("Resource")
    .values({
      permalink,
      siteId: site.id,
      parentId: collectionId,
      title,
      type: ResourceType.CollectionLink,
      state,
      draftBlobId: blob.id,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  if (state === ResourceState.Published && !userId) {
    throw new Error(
      "Precondition failed, we need a valid `userId` in order to publish",
    )
  }

  if (state === ResourceState.Published && userId) {
    const version = await db
      .insertInto("Version")
      .values({
        versionNum: 1,
        resourceId: collectionLink.id,
        blobId: blob.id,
        publishedBy: userId,
      })
      .returning("id")
      .executeTakeFirstOrThrow()

    collectionLink = await db
      .updateTable("Resource")
      .where("id", "=", collectionLink.id)
      .set({
        publishedVersionId: version.id,
        draftBlobId: null,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
  }

  return {
    site,
    navbar,
    footer,
    collectionLink,
    blob,
  }
}

export const setupCollectionMeta = async ({
  siteId: siteIdProp,
  collectionId,
}: {
  siteId?: number
  collectionId: string
}) => {
  const { site, navbar, footer } = await setupSite(siteIdProp, !!siteIdProp)

  const collectionMeta = await db
    .insertInto("Resource")
    .values({
      siteId: site.id,
      parentId: collectionId,
      title: "collection meta",
      permalink: "collection-meta",
      type: ResourceType.CollectionMeta,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  return {
    site,
    navbar,
    footer,
    collectionMeta,
  }
}

export const setupFolderMeta = async ({
  siteId: siteIdProp,
  folderId,
}: {
  siteId?: number
  folderId: string
}) => {
  const { site, navbar, footer } = await setupSite(siteIdProp, !!siteIdProp)

  const folderMeta = await db
    .insertInto("Resource")
    .values({
      siteId: site.id,
      parentId: folderId,
      title: "Folder meta",
      permalink: "folder-meta",
      type: ResourceType.FolderMeta,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  return {
    site,
    navbar,
    footer,
    folderMeta,
  }
}

export const setUpWhitelist = async ({
  email,
  expiry,
}: {
  email: string
  expiry?: Date
}) => {
  return db
    .insertInto("Whitelist")
    .values({
      email: email.toLowerCase(),
      expiry: expiry ?? null,
    })
    .onConflict((oc) =>
      oc
        .column("email")
        .doUpdateSet((eb) => ({ email: eb.ref("excluded.email") })),
    )
    .returningAll()
    .executeTakeFirstOrThrow()
}

export const setupIsomerAdmin = async ({
  userId,
  role = IsomerAdminRole.Core,
  expiry = null,
}: {
  userId: string
  role?: IsomerAdminRole
  expiry?: Date | null
}) => {
  return db
    .insertInto("IsomerAdmin")
    .values({ userId, role, expiry })
    .returningAll()
    .executeTakeFirstOrThrow()
}

export const setupUser = async ({
  name = "Test User",
  userId = nanoid(),
  email,
  phone = "",
  isDeleted = false,
  lastLoginAt = null,
}: {
  name?: string
  userId?: string
  email?: string
  phone?: string
  isDeleted?: boolean
  lastLoginAt?: Date | null
}) => {
  return db
    .insertInto("User")
    .values({
      id: userId,
      name,
      email: email ?? `${nanoid()}@test.com`,
      phone: phone,
      deletedAt: isDeleted ? MOCK_STORY_DATE : null,
      lastLoginAt,
    })
    .returningAll()
    .executeTakeFirstOrThrow()
}

export const setupFullSite = async () => {
  const { site, folder: parentFolder } = await setupFolder({})
  const { page: rootPage } = await setupPageResource({
    resourceType: "RootPage",
    siteId: site.id,
  })
  const { page: childPage } = await setupPageResource({
    resourceType: "Page",
    parentId: parentFolder.id,
    siteId: site.id,
  })
  const { folder } = await setupFolder({
    siteId: site.id,
    parentId: parentFolder.id,
  })
  const { collection } = await setupCollection({
    siteId: site.id,
  })

  const { page: collectionPage } = await setupPageResource({
    resourceType: "CollectionPage",
    parentId: collection.id,
  })
  const { page: collectionLink } = await setupPageResource({
    resourceType: "CollectionLink",
    parentId: collection.id,
  })
  const { page: collectionIndex } = await setupPageResource({
    resourceType: "IndexPage",
    parentId: collection.id,
  })

  return {
    site,
    rootPage,
    rootFolder: parentFolder,
    childPage,
    childFolder: folder,
    rootCollection: collection,
    collectionPage,
    collectionLink,
    collectionIndex,
  }
}

type SetupCodeBuildJobParams = Pick<CodeBuildJobs, "userId" | "startedAt"> & {
  arn: string
} & Partial<Pick<CodeBuildJobs, "status" | "emailSent" | "isScheduled">> & {
    omitResourceId?: boolean
    siteId?: number
    permalink?: string
  }

export const setupCodeBuildJob = async ({
  userId,
  startedAt,
  isScheduled,
  arn,
  siteId,
  permalink,
  status = "IN_PROGRESS",
  emailSent = false,
  omitResourceId = false,
}: SetupCodeBuildJobParams) => {
  const buildId = buildIdFromArn(arn)
  if (!buildId) {
    throw new Error(`Invalid buildId format: ${arn}`)
  }
  const { page, site } = await setupPageResource({
    resourceType: ResourceType.Page,
    siteId,
    permalink,
  })
  const codebuildJob = await db
    .insertInto("CodeBuildJobs")
    .values({
      siteId: site.id,
      resourceId: omitResourceId ? null : page.id,
      userId,
      buildId,
      startedAt,
      status,
      emailSent,
      isScheduled,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  return { site, page, codebuildJob }
}

export const createSupersededBuildRows = async ({
  supersedingBuild,
  resourceId,
  userId,
  numberOfSupersededBuilds = 1,
}: {
  supersedingBuild: Omit<CodeBuildJobs, "resourceId" | "userId" | "id">
  resourceId: string // the resourceId does NOT need to be the same as the superseding build
  userId: string // the userId does NOT need to be the same as the superseding build
  numberOfSupersededBuilds?: number
}) => {
  await db
    .insertInto("CodeBuildJobs")
    .values(
      Array.from({ length: numberOfSupersededBuilds }).map((_, i) => ({
        buildId: "test-build-id-superseded-" + i,
        siteId: supersedingBuild.siteId,
        startedAt: supersedingBuild.startedAt,
        isScheduled: supersedingBuild.isScheduled,
        supersededByBuildId: supersedingBuild.buildId,
        resourceId,
        userId,
      })),
    )
    .execute()
}

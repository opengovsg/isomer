import type { UnwrapTagged } from "type-fest"
import crypto from "crypto"
import {
  collectionPageBlobContent,
  setupCollection,
  setupCollectionLink,
  setupCollectionPage,
  setupFolder,
  setupPageResource,
} from "tests/integration/helpers/seed"
import { DEFAULT_BLOCKS } from "~/components/PageEditor/constants"
import { INDEX_PAGE_PERMALINK } from "~/constants/sitemap"
import { db, jsonb } from "~/server/modules/database"
import {
  ResourceState,
  ResourceType,
  type ScheduledAction,
} from "~prisma/generated/generatedEnums"

export const SEEDED_PROSE_BLOCK_LABEL = "Test block"

export const SEEDED_CALLOUT_BLOCK_LABEL = "Test Callout content"

const defaultCalloutText =
  DEFAULT_BLOCKS.callout.content.content[0]?.content[0]?.text
if (!defaultCalloutText) {
  throw new Error("DEFAULT_BLOCKS.callout has no paragraph text")
}
export const DEFAULT_CALLOUT_BLOCK_LABEL = defaultCalloutText

export const seedArticlePage = async ({
  siteId,
  pageTitle = "E2E Article Page",
}: {
  siteId: number
  pageTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const blob = await db
    .insertInto("Blob")
    .values({
      content: jsonb({
        ...collectionPageBlobContent(),
        content: [
          {
            type: "prose",
            content: [
              {
                type: "paragraph",
                content: [{ text: SEEDED_PROSE_BLOCK_LABEL, type: "text" }],
              },
            ],
          },
        ],
      }),
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  const { page } = await setupPageResource({
    siteId,
    resourceType: ResourceType.Page,
    parentId: null,
    blobId: blob.id,
    title: pageTitle,
    permalink: `e2e-article-${suffix}`,
  })
  return { page }
}

const databasePageBlobContent = (
  summary: string,
  dgsResourceId?: string,
): UnwrapTagged<PrismaJson.BlobJsonContent> => ({
  layout: "database",
  page: {
    contentPageHeader: { summary },
    database: dgsResourceId
      ? { dataSource: { type: "dgs", resourceId: dgsResourceId } }
      : { dataSource: { type: "native" }, headers: [], items: [] },
  },
  content: [],
  version: "0.1.0",
})

export const seedDatabasePage = async ({
  siteId,
  pageTitle = "E2E Database Page",
  dgsResourceId,
}: {
  siteId: number
  pageTitle?: string
  dgsResourceId?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const blob = await db
    .insertInto("Blob")
    .values({
      content: jsonb(
        databasePageBlobContent(
          "This is the database page summary",
          dgsResourceId,
        ),
      ),
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  const { page } = await setupPageResource({
    siteId,
    resourceType: ResourceType.Page,
    parentId: null,
    blobId: blob.id,
    title: pageTitle,
    permalink: `e2e-database-${suffix}`,
  })
  return { page }
}

const DEFAULT_FOLDER_INDEX_PAGE_CONTENT: UnwrapTagged<PrismaJson.BlobJsonContent>["content"] =
  [
    {
      type: "childrenpages",
      variant: "rows",
      showSummary: true,
      showThumbnail: false,
      childrenPagesOrdering: [],
    },
  ]

const folderIndexPageBlobContent = (
  title: string,
  content: UnwrapTagged<PrismaJson.BlobJsonContent>["content"] = DEFAULT_FOLDER_INDEX_PAGE_CONTENT,
): UnwrapTagged<PrismaJson.BlobJsonContent> => ({
  layout: "index",
  page: {
    title,
    contentPageHeader: { summary: `Pages in ${title}` },
  },
  content,
  version: "0.1.0",
})

export const seedFolderIndexPage = async ({
  siteId,
  folderTitle = "E2E Seed Folder",
  content,
}: {
  siteId: number
  folderTitle?: string
  content?: UnwrapTagged<PrismaJson.BlobJsonContent>["content"]
}) => {
  const { folder } = await seedFolder({ siteId, folderTitle })

  const blob = await db
    .insertInto("Blob")
    .values({
      content: jsonb(folderIndexPageBlobContent(folderTitle, content)),
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  const indexPage = await db
    .insertInto("Resource")
    .values({
      title: folderTitle,
      permalink: INDEX_PAGE_PERMALINK,
      siteId,
      parentId: folder.id,
      draftBlobId: blob.id,
      type: ResourceType.IndexPage,
      state: ResourceState.Draft,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  return { folder, indexPage }
}

const legacyContentIndexPageBlobContent = (
  summary: string,
): UnwrapTagged<PrismaJson.BlobJsonContent> => ({
  layout: "content",
  page: {
    contentPageHeader: { summary },
  },
  content: [
    {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [{ text: SEEDED_PROSE_BLOCK_LABEL, type: "text" }],
        },
      ],
    },
  ],
  version: "0.1.0",
})

export const seedFolderLegacyContentIndexPage = async ({
  siteId,
  folderTitle = "E2E Legacy Index Folder",
  summary = "This is some legacy custom content on the index page",
}: {
  siteId: number
  folderTitle?: string
  summary?: string
}) => {
  const { folder } = await seedFolder({ siteId, folderTitle })

  const blob = await db
    .insertInto("Blob")
    .values({ content: jsonb(legacyContentIndexPageBlobContent(summary)) })
    .returningAll()
    .executeTakeFirstOrThrow()

  const indexPage = await db
    .insertInto("Resource")
    .values({
      title: folderTitle,
      permalink: INDEX_PAGE_PERMALINK,
      siteId,
      parentId: folder.id,
      draftBlobId: blob.id,
      type: ResourceType.IndexPage,
      state: ResourceState.Draft,
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  return { folder, indexPage }
}

export const seedHomepageHero = async ({
  siteId,
  heroTitle = "E2E Homepage Hero",
  variant = "searchbar",
  subtitle,
  backgroundUrl,
}: {
  siteId: number
  heroTitle?: string
  variant?: "searchbar" | "gradient"
  subtitle?: string
  backgroundUrl?: string
}) => {
  const rootPage = await db
    .selectFrom("Resource")
    .where("siteId", "=", siteId)
    .where("type", "=", ResourceType.RootPage)
    .select("id")
    .executeTakeFirstOrThrow()

  const heroContent =
    variant === "searchbar"
      ? {
          type: "hero" as const,
          variant: "searchbar" as const,
          title: heroTitle,
          ...(subtitle ? { subtitle } : {}),
        }
      : {
          type: "hero" as const,
          variant: "gradient" as const,
          title: heroTitle,
          backgroundUrl: backgroundUrl ?? "/placeholder_no_image.png",
          ...(subtitle ? { subtitle } : {}),
        }

  const blob = await db
    .insertInto("Blob")
    .values({
      content: jsonb({
        layout: "homepage",
        page: {},
        content: [heroContent],
        version: "0.1.0",
      } satisfies UnwrapTagged<PrismaJson.BlobJsonContent>),
    })
    .returningAll()
    .executeTakeFirstOrThrow()

  await db
    .updateTable("Resource")
    .set({ draftBlobId: blob.id })
    .where("id", "=", rootPage.id)
    .execute()

  return { rootPageId: rootPage.id }
}

const collectionIndexBlobContent = (
  title: string,
): UnwrapTagged<PrismaJson.BlobJsonContent> => ({
  layout: "collection",
  page: {
    title,
    subtitle:
      "Read up-to-date news articles, speeches, and press releases here.",
    sortOrder: "date-desc",
  },
  content: [],
  version: "0.1.0",
})

const seedCollectionIndexPage = async ({
  siteId,
  collectionId,
  title,
}: {
  siteId: number
  collectionId: string
  title: string
}) => {
  const blob = await db
    .insertInto("Blob")
    .values({ content: jsonb(collectionIndexBlobContent(title)) })
    .returningAll()
    .executeTakeFirstOrThrow()

  return db
    .insertInto("Resource")
    .values({
      title,
      permalink: INDEX_PAGE_PERMALINK,
      siteId,
      parentId: collectionId,
      draftBlobId: blob.id,
      type: ResourceType.IndexPage,
      state: ResourceState.Draft,
    })
    .returningAll()
    .executeTakeFirstOrThrow()
}

export const seedFolder = async ({
  siteId,
  folderTitle = "E2E Seed Folder",
}: {
  siteId: number
  folderTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { folder } = await setupFolder({
    siteId,
    title: folderTitle,
    permalink: `e2e-folder-${suffix}`,
  })
  return { folder }
}

export const seedNestedFolder = async ({
  siteId,
  parentFolderTitle = "E2E Parent Folder",
  childFolderTitle = "E2E Nested Folder",
}: {
  siteId: number
  parentFolderTitle?: string
  childFolderTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { folder: parentFolder } = await seedFolder({
    siteId,
    folderTitle: parentFolderTitle,
  })
  const { folder: childFolder } = await setupFolder({
    siteId,
    title: childFolderTitle,
    permalink: `e2e-nested-folder-${suffix}`,
    parentId: parentFolder.id,
  })
  return { parentFolder, childFolder }
}

export const seedRootPage = async ({
  siteId,
  userId,
  state = ResourceState.Draft,
  pageTitle,
  pagePermalink,
}: {
  siteId: number
  userId?: string
  state?: ResourceState
  pageTitle: string
  pagePermalink?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { page } = await setupPageResource({
    siteId,
    resourceType: ResourceType.Page,
    parentId: null,
    title: pageTitle,
    permalink: pagePermalink ?? `e2e-page-${suffix}`,
    state,
    userId,
  })
  return { page }
}

// Seeds a live (published) page — Published state + a published version, which
// is what "live" means to the unpublish flow. Pass `scheduledAt` +
// `scheduledAction` to seed a page that's also scheduled (e.g. a pending
// unpublish). `parentId`/`resourceType` let callers seed a container's index
// page or a child under it.
export const seedPublishedPage = async ({
  siteId,
  userId,
  pageTitle = "E2E Live Page",
  pagePermalink,
  parentId = null,
  resourceType = ResourceType.Page,
  scheduledAt = null,
  scheduledAction = null,
}: {
  siteId: number
  userId: string
  pageTitle?: string
  pagePermalink?: string
  parentId?: string | null
  resourceType?: ResourceType
  scheduledAt?: Date | null
  scheduledAction?: ScheduledAction | null
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { page } = await setupPageResource({
    siteId,
    resourceType,
    parentId,
    title: pageTitle,
    permalink: pagePermalink ?? `e2e-live-${suffix}`,
    state: ResourceState.Published,
    userId,
    scheduledAt,
    scheduledBy: scheduledAt ? userId : null,
    scheduledAction,
  })
  return { page }
}

export const seedFolderWithPage = async ({
  siteId,
  userId,
  state = ResourceState.Draft,
  pageTitle = "E2E Seed Page",
  pagePermalink,
  folderTitle = "E2E Seed Folder",
}: {
  siteId: number
  userId?: string
  state?: ResourceState
  pageTitle?: string
  pagePermalink?: string
  folderTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { folder } = await seedFolder({ siteId, folderTitle })
  const { page } = await setupPageResource({
    siteId,
    resourceType: ResourceType.Page,
    parentId: folder.id,
    title: pageTitle,
    permalink: pagePermalink ?? `e2e-page-${suffix}`,
    state,
    userId,
  })
  return { folder, page }
}

export const seedPagesInFolder = async ({
  siteId,
  folderId,
  count,
  titlePrefix = "E2E Sort Item",
}: {
  siteId: number
  folderId: string
  count: number
  titlePrefix?: string
}) =>
  Promise.all(
    Array.from({ length: count }, (_, i) => {
      const suffix = crypto.randomUUID().slice(0, 8)
      const title = `${titlePrefix} ${String(i + 1).padStart(2, "0")}`
      return setupPageResource({
        siteId,
        resourceType: ResourceType.Page,
        parentId: folderId,
        title,
        permalink: `e2e-sort-item-${i + 1}-${suffix}`,
      })
    }),
  )

export const seedPageInFolder = async ({
  siteId,
  folderId,
  pageTitle = "E2E Nested Page",
  pagePermalink,
  updatedAt,
  state = ResourceState.Draft,
  userId,
}: {
  siteId: number
  folderId: string
  pageTitle?: string
  pagePermalink?: string
  updatedAt?: Date
  state?: ResourceState
  userId?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { page } = await setupPageResource({
    siteId,
    resourceType: ResourceType.Page,
    parentId: folderId,
    title: pageTitle,
    permalink: pagePermalink ?? `e2e-nested-page-${suffix}`,
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    state,
    userId,
  })

  return { page }
}

export const seedFolderWithChildPage = async ({
  siteId,
  folderTitle = "E2E Seed Folder",
  pageTitle = "E2E Child Page",
}: {
  siteId: number
  folderTitle?: string
  pageTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { folder } = await seedFolder({ siteId, folderTitle })
  const { page } = await setupPageResource({
    siteId,
    resourceType: ResourceType.Page,
    parentId: folder.id,
    title: pageTitle,
    permalink: `e2e-child-page-${suffix}`,
  })
  return { folder, childPage: page }
}

export const seedCollectionWithPage = async ({
  siteId,
  collectionTitle = "E2E Seed Collection",
  pageTitle = "E2E Collection Page",
  state,
  userId,
}: {
  siteId: number
  collectionTitle?: string
  pageTitle?: string
  state?: ResourceState
  userId?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { collection } = await setupCollection({
    siteId,
    title: collectionTitle,
    permalink: `e2e-collection-${suffix}`,
    state:
      state === ResourceState.Published
        ? ResourceState.Published
        : ResourceState.Draft,
  })
  await seedCollectionIndexPage({
    siteId,
    collectionId: collection.id,
    title: collectionTitle,
  })
  const { page } = await setupCollectionPage({
    siteId,
    parentId: collection.id,
    title: pageTitle,
    permalink: `e2e-collection-page-${suffix}`,
    state,
    userId,
  })
  return { collection, collectionPage: page }
}

export const seedTwoCollections = async ({
  siteId,
  sourceCollectionTitle = "E2E Source Collection",
  destCollectionTitle = "E2E Dest Collection",
  collectionPageTitle = "E2E Movable Collection Page",
}: {
  siteId: number
  sourceCollectionTitle?: string
  destCollectionTitle?: string
  collectionPageTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { collection: sourceCollection } = await setupCollection({
    siteId,
    title: sourceCollectionTitle,
    permalink: `e2e-src-collection-${suffix}`,
  })
  await seedCollectionIndexPage({
    siteId,
    collectionId: sourceCollection.id,
    title: sourceCollectionTitle,
  })
  const { collection: destCollection } = await setupCollection({
    siteId,
    title: destCollectionTitle,
    permalink: `e2e-dest-collection-${suffix}`,
  })
  await seedCollectionIndexPage({
    siteId,
    collectionId: destCollection.id,
    title: destCollectionTitle,
  })
  const { page: collectionPage } = await setupCollectionPage({
    siteId,
    parentId: sourceCollection.id,
    title: collectionPageTitle,
    permalink: `e2e-movable-col-page-${suffix}`,
  })
  return { sourceCollection, destCollection, collectionPage }
}

export const seedCollectionWithLink = async ({
  siteId,
  collectionTitle = "E2E Seed Collection",
  linkTitle = "E2E Collection Link",
}: {
  siteId: number
  collectionTitle?: string
  linkTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { collection } = await setupCollection({
    siteId,
    title: collectionTitle,
    permalink: `e2e-collection-${suffix}`,
  })
  await seedCollectionIndexPage({
    siteId,
    collectionId: collection.id,
    title: collectionTitle,
  })
  const { collectionLink } = await setupCollectionLink({
    siteId,
    collectionId: collection.id,
    title: linkTitle,
    permalink: `e2e-collection-link-${suffix}`,
  })
  return { collection, collectionLink }
}

export const seedRootCollection = async ({
  siteId,
  collectionTitle = "E2E Root Collection",
}: {
  siteId: number
  collectionTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { collection } = await setupCollection({
    siteId,
    title: collectionTitle,
    permalink: `e2e-root-collection-${suffix}`,
  })
  return { collection }
}

export const seedCollection = async ({
  siteId,
  collectionTitle = "E2E Seed Collection",
}: {
  siteId: number
  collectionTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { collection } = await setupCollection({
    siteId,
    title: collectionTitle,
    permalink: `e2e-collection-${suffix}`,
  })
  const indexPage = await seedCollectionIndexPage({
    siteId,
    collectionId: collection.id,
    title: collectionTitle,
  })
  return { collection, indexPage }
}

export const seedCollectionLink = async ({
  siteId,
  collectionId,
  linkTitle = "E2E Collection Link",
}: {
  siteId: number
  collectionId: string
  linkTitle?: string
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const { collectionLink } = await setupCollectionLink({
    siteId,
    collectionId,
    title: linkTitle,
    permalink: `e2e-collection-link-${suffix}`,
  })
  return { collectionLink }
}

import { createDb, ResourceState, ResourceType } from "@isomer/db"

// Studio's own defaults, so the seed holds the blocks editors actually insert
// and picks up new ones without edits here.
// shortcut: imports apps/studio source by path, breaks if those files gain ~/ imports; move the defaults into @opengovsg/isomer-components then
import {
  ARTICLE_ALLOWED_BLOCKS,
  CONTENT_ALLOWED_BLOCKS,
  DEFAULT_BLOCKS,
  HOMEPAGE_ALLOWED_BLOCKS,
  INDEX_ALLOWED_BLOCKS,
} from "../../../../../apps/studio/src/components/PageEditor/constants"
import { PAGE_BLOB } from "../../../../../apps/studio/src/server/modules/site/constants"

const paragraph = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
})

// Studio's default prose is one empty paragraph, so every other rich-text
// element an editor can add is seeded here
const RICH_TEXT_BLOCK = {
  type: "prose",
  content: [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Rich text" }],
    },
    paragraph("A paragraph"),
    {
      type: "orderedList",
      attrs: { start: 1 },
      content: [{ type: "listItem", content: [paragraph("First step")] }],
    },
    {
      type: "unorderedList",
      content: [{ type: "listItem", content: [paragraph("A point")] }],
    },
    { type: "divider" },
    {
      type: "table",
      attrs: { caption: "A table" },
      content: [
        {
          type: "tableRow",
          content: [{ type: "tableHeader", content: [paragraph("Header")] }],
        },
        {
          type: "tableRow",
          content: [{ type: "tableCell", content: [paragraph("Cell")] }],
        },
      ],
    },
  ],
}

// Studio inserts this as a placeholder an editor must fill before Studio will
// save the page (collectionblock is filled per site, in seedPublishingSite)
const FILLED_BLOCKS: Record<string, object> = {
  accordion: {
    ...DEFAULT_BLOCKS.accordion,
    details: { type: "prose", content: [paragraph("Details")] },
  },
}

// The blocks Studio's picker offers on a layout, as Studio inserts them
const pickerBlocks = (
  sections: { types: string[] }[],
  filled: Record<string, object> = {},
) =>
  sections
    .flatMap((section) => section.types)
    .map(
      (type) =>
        filled[type] ??
        FILLED_BLOCKS[type] ??
        DEFAULT_BLOCKS[type as keyof typeof DEFAULT_BLOCKS],
    )

// Blocks with a Studio default that no picker offers reach pages another way
// (raw JSON, database pages). Not seeded: hero (comes from PAGE_BLOB) and
// dynamiccomponentlist (fetches data.gov.sg at view time).
const PICKER_TYPES = new Set<string>(
  [
    HOMEPAGE_ALLOWED_BLOCKS,
    CONTENT_ALLOWED_BLOCKS,
    ARTICLE_ALLOWED_BLOCKS,
    INDEX_ALLOWED_BLOCKS,
  ].flatMap((sections) => sections.flatMap((section) => section.types)),
)
const UNPICKED_BLOCKS = Object.entries(DEFAULT_BLOCKS)
  .filter(
    ([type, block]) =>
      block && !PICKER_TYPES.has(type) && type !== "dynamiccomponentlist",
  )
  .map(([type, block]) => FILLED_BLOCKS[type] ?? block)

const DB_HOST = process.env.TEST_DB_HOST ?? ""
const DB_PORT = process.env.TEST_DB_PORT ?? ""
const DB_USERNAME = process.env.TEST_DB_USERNAME ?? ""
const DB_PASSWORD = process.env.TEST_DB_PASSWORD ?? ""
const DB_NAME = process.env.TEST_DB_NAME ?? ""

export const TEST_DATABASE_URL = `postgres://${DB_USERNAME}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}`

export const db = createDb({
  connectionString: TEST_DATABASE_URL,
})

const USER_ID = "publishing-e2e-user"

export const NAVBAR_CONTENT = {
  items: [{ name: "Who we are", url: "/about" }],
}
export const FOOTER_CONTENT = {
  siteNavItems: [{ title: "Who we are", url: "/about" }],
  // Must be seeded pages: the full build fails on links to missing pages
  contactUsLink: "/about",
  privacyStatementLink: "/about",
  termsOfUseLink: "/about",
}
export const SITE_CONFIG = {
  siteName: "E2E Test Site",
  url: "https://e2e.example.com",
  isGovernment: true,
  logoUrl: "/images/logo.svg",
}
// The site-theme Tailwind preset reads colors.brand.{canvas,interaction} at
// template build time, so the seeded theme must be structurally valid
export const SITE_THEME = {
  colors: {
    brand: {
      canvas: {
        default: "#e6ecef",
        alt: "#bfcfd7",
        backdrop: "#80a0af",
        inverse: "#00405f",
      },
      interaction: {
        default: "#00405f",
        hover: "#002e44",
        pressed: "#00283b",
      },
    },
  },
}

const seedSite = async ({
  name,
  config = {},
  theme = null,
}: {
  name: string
  config?: object
  theme?: object | null
}) => {
  const site = await db
    .insertInto("Site")
    .values({ name, config, theme })
    .returning("id")
    .executeTakeFirstOrThrow()
  return site.id
}

const seedFolder = async ({
  siteId,
  type,
  title,
  permalink,
  parentId = null,
}: {
  siteId: number
  type: typeof ResourceType.Folder | typeof ResourceType.Collection
  title: string
  permalink: string
  parentId?: string | null
}) => {
  const folder = await db
    .insertInto("Resource")
    .values({
      siteId,
      type,
      title,
      permalink,
      parentId,
      state: ResourceState.Published,
    })
    .returning("id")
    .executeTakeFirstOrThrow()
  return folder.id
}

const seedPage = async ({
  siteId,
  type,
  title,
  permalink,
  parentId = null,
  content,
  publish = true,
}: {
  siteId: number
  type: ResourceType
  title: string
  permalink: string
  parentId?: string | null
  content: object
  publish?: boolean
}) => {
  const blob = await db
    .insertInto("Blob")
    .values({ content })
    .returning("id")
    .executeTakeFirstOrThrow()

  const page = await db
    .insertInto("Resource")
    .values({
      siteId,
      type,
      title,
      permalink,
      parentId,
      ...(publish
        ? { state: ResourceState.Published }
        : { state: ResourceState.Draft, draftBlobId: blob.id }),
    })
    .returning("id")
    .executeTakeFirstOrThrow()

  if (publish) {
    const version = await db
      .insertInto("Version")
      .values({
        versionNum: 1,
        resourceId: page.id,
        blobId: blob.id,
        publishedBy: USER_ID,
      })
      .returning("id")
      .executeTakeFirstOrThrow()
    await db
      .updateTable("Resource")
      .set({ publishedVersionId: version.id })
      .where("id", "=", page.id)
      .execute()
  }

  return page.id
}

const seedRedirect = async ({
  siteId,
  source,
  destination,
  deletedAt = null,
}: {
  siteId: number
  source: string
  destination: string
  deletedAt?: Date | null
}) => {
  await db
    .insertInto("Redirect")
    .values({ siteId, source, destination, deletedAt })
    .execute()
}

// One rich site covering every code path the publishing script handles:
// homepage, FolderMeta ordering, folder with its own index page, dangling
// folder and collection (auto-generated index pages), drafts, redirects,
// and a second site to verify site scoping
export const seedPublishingSite = async () => {
  await db
    .insertInto("User")
    .values({
      id: USER_ID,
      name: "Publishing E2E",
      email: "publishing-e2e@example.com",
      phone: "",
    })
    .execute()

  const siteId = await seedSite({
    name: "E2E Test Site",
    config: SITE_CONFIG,
    theme: SITE_THEME,
  })
  await db
    .insertInto("Navbar")
    .values({ siteId, content: NAVBAR_CONTENT })
    .execute()
  await db
    .insertInto("Footer")
    .values({ siteId, content: FOOTER_CONTENT })
    .execute()

  // Orders the root-level children; "_meta" must also be stripped from permalinks
  await seedPage({
    siteId,
    type: ResourceType.FolderMeta,
    title: "Root meta",
    permalink: "_meta",
    content: {
      order: ["news", "about", "dangling", "search", "blocks", "more-blocks"],
    },
  })

  // Every Studio site has one (SEARCH_PAGE_BLOB); the 404 page links to it
  await seedPage({
    siteId,
    type: ResourceType.Page,
    title: "Search",
    permalink: "search",
    content: {
      version: "0.1.0",
      layout: "search",
      page: { description: "Search results" },
      content: [],
    },
  })

  // A folder with its own index page and a child page
  const aboutFolderId = await seedFolder({
    siteId,
    type: ResourceType.Folder,
    title: "Who we are",
    permalink: "about",
  })
  const aboutIndexPageId = await seedPage({
    siteId,
    type: ResourceType.IndexPage,
    title: "Who we are",
    permalink: "_index",
    parentId: aboutFolderId,
    content: {
      version: "0.1.0",
      layout: "index",
      page: { contentPageHeader: { summary: "All about us" } },
      content: pickerBlocks(INDEX_ALLOWED_BLOCKS),
    },
  })
  const ourTeamPageId = await seedPage({
    siteId,
    type: ResourceType.Page,
    title: "Our team",
    permalink: "our-team",
    parentId: aboutFolderId,
    content: {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: ["Meet", "the team"] } },
      content: [{ type: "image", src: "/images/team.png", alt: "The team" }],
    },
  })

  // A folder WITHOUT an index page: the script must auto-generate one
  const danglingFolderId = await seedFolder({
    siteId,
    type: ResourceType.Folder,
    title: "All the danglers",
    permalink: "dangling",
  })
  await seedPage({
    siteId,
    type: ResourceType.Page,
    title: "Lonely page",
    permalink: "lonely-page",
    parentId: danglingFolderId,
    content: {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: "A lonely page" } },
      content: [],
    },
  })

  // A collection (also without an index page) with a page and a link
  const newsCollectionId = await seedFolder({
    siteId,
    type: ResourceType.Collection,
    title: "News",
    permalink: "news",
  })
  await seedPage({
    siteId,
    type: ResourceType.CollectionPage,
    title: "Zebra article",
    permalink: "zebra-article",
    parentId: newsCollectionId,
    content: {
      version: "0.1.0",
      layout: "article",
      page: {
        date: "15/01/2026",
        category: "Press releases",
        articlePageHeader: { summary: "Zebra article summary" },
        image: { src: "/images/zebra.png", alt: "A zebra" },
      },
      content: pickerBlocks(ARTICLE_ALLOWED_BLOCKS),
    },
  })
  await seedPage({
    siteId,
    type: ResourceType.CollectionLink,
    title: "Alpha link",
    permalink: "alpha-link",
    parentId: newsCollectionId,
    content: {
      version: "0.1.0",
      layout: "link",
      page: {
        ref: "https://example.com",
        date: "01/01/2026",
        category: "Press releases",
        description: "An external link",
      },
      content: [],
    },
  })

  // Seeded after the collection its collectionblock points at
  const rootPageId = await seedPage({
    siteId,
    type: ResourceType.RootPage,
    title: "Home",
    permalink: "",
    content: {
      version: "0.1.0",
      layout: "homepage",
      page: { description: "The official E2E test site" },
      content: [
        // Every new Studio site starts with this hero; the picker can't add one
        ...PAGE_BLOB.content.filter((block) => block.type === "hero"),
        ...pickerBlocks(HOMEPAGE_ALLOWED_BLOCKS, {
          collectionblock: {
            ...DEFAULT_BLOCKS.collectionblock,
            collectionReferenceLink: `[resource:${siteId}:${newsCollectionId}]`,
          },
        }),
      ],
    },
  })

  await seedPage({
    siteId,
    type: ResourceType.Page,
    title: "Content blocks",
    permalink: "blocks",
    content: {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: "Every content page block" } },
      content: [...pickerBlocks(CONTENT_ALLOWED_BLOCKS), RICH_TEXT_BLOCK],
    },
  })

  await seedPage({
    siteId,
    type: ResourceType.Page,
    title: "More blocks",
    permalink: "more-blocks",
    content: {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: "Blocks no picker offers" } },
      content: UNPICKED_BLOCKS,
    },
  })

  // A draft-only page: must NOT be published
  const draftPageId = await seedPage({
    siteId,
    type: ResourceType.Page,
    title: "Secret draft",
    permalink: "draft-page",
    content: {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: "Not ready yet" } },
      content: [],
    },
    publish: false,
  })

  await seedRedirect({ siteId, source: "/old-about", destination: "/about" })
  await seedRedirect({ siteId, source: "/old-news", destination: "/news" })
  await seedRedirect({
    siteId,
    source: "/deleted",
    destination: "/gone",
    deletedAt: new Date(),
  })
  // Reference destinations: resolved to the page's current permalink at publish
  await seedRedirect({
    siteId,
    source: "/ref-page",
    destination: `[resource:${siteId}:${ourTeamPageId}]`,
  })
  // Reproduces ISOM-2525: a redirect created before a folder rename now
  // resolves to the exact same live URL as its source and must not be emitted.
  await seedRedirect({
    siteId,
    source: "/about/our-team",
    destination: `[resource:${siteId}:${ourTeamPageId}]`,
  })
  // Folder variant of the same failure: the wildcard resolver appends the
  // matched remainder, so /about/* -> /about sends every request back to the
  // exact path it started from.
  await seedRedirect({
    siteId,
    source: "/about/*",
    destination: `[resource:${siteId}:${aboutFolderId}]`,
  })
  // A reference to an index page resolves to its folder (the "_index" segment
  // is stripped, matching what the editor displays)
  await seedRedirect({
    siteId,
    source: "/ref-index",
    destination: `[resource:${siteId}:${aboutIndexPageId}]`,
  })
  // A reference to the folder itself resolves via its published index page to
  // the folder's URL
  await seedRedirect({
    siteId,
    source: "/ref-folder",
    destination: `[resource:${siteId}:${aboutFolderId}]`,
  })
  // A reference to a folder with no published index page is dropped
  await seedRedirect({
    siteId,
    source: "/ref-dangling-folder",
    destination: `[resource:${siteId}:${danglingFolderId}]`,
  })
  // A reference to the root page resolves to "/"
  await seedRedirect({
    siteId,
    source: "/ref-root",
    destination: `[resource:${siteId}:${rootPageId}]`,
  })
  // A reference to an unpublished page is dropped
  await seedRedirect({
    siteId,
    source: "/ref-draft",
    destination: `[resource:${siteId}:${draftPageId}]`,
  })
  // A reference whose embedded siteId is not this site is dropped
  await seedRedirect({
    siteId,
    source: "/ref-wrong-site",
    destination: `[resource:${siteId + 999}:${ourTeamPageId}]`,
  })

  // A second site: nothing from it may leak into the output
  const otherSiteId = await seedSite({ name: "Other site" })
  await seedPage({
    siteId: otherSiteId,
    type: ResourceType.RootPage,
    title: "Other home",
    permalink: "",
    content: {
      version: "0.1.0",
      layout: "homepage",
      page: { description: "Other site" },
      content: [],
    },
  })
  await seedPage({
    siteId: otherSiteId,
    type: ResourceType.Page,
    title: "Other page",
    permalink: "other-page",
    content: {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: "Other site page" } },
      content: [],
    },
  })
  await seedRedirect({
    siteId: otherSiteId,
    source: "/other-old",
    destination: "/other-new",
  })

  return {
    siteId,
    aboutFolderId,
    danglingFolderId,
    newsCollectionId,
    rootPageId,
    aboutIndexPageId,
    ourTeamPageId,
    draftPageId,
  }
}

import type { SiteWideAssetSource } from "~/schemas/asset"
import { resetTables } from "tests/integration/helpers/db"
import { mockGrowthBook } from "tests/integration/helpers/growthbook/mockInstance"
import {
  setupFolder,
  setupPageResource,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import {
  applyGrowthBookOverride,
  mockFeatureFlags,
} from "~/lib/growthbookOffline"
import { createBaseLogger } from "~/lib/logger"
import {
  AssetLinkSource,
  AssetStatus,
  ResourceType,
} from "~prisma/generated/generatedEnums"

import { db } from "../../database"
import {
  publishPageResource,
  unpublishPageResource,
  updateBlobById,
} from "../../resource/resource.service"
import {
  deleteAssetLinksForResourceTree,
  lockAssets,
} from "../assetLink.service"
import {
  extractAssetFolders,
  syncSiteWideAssetLinks,
} from "../assetUsage.service"

const UUID_A = "11111111-1111-4111-8111-111111111111"
// Postgres error raised by NOWAIT when another transaction holds the lock
const PG_LOCK_NOT_AVAILABLE = "55P03"
const UUID_B = "22222222-2222-4222-8222-222222222222"

const pageContent = (...srcs: string[]) => ({
  layout: "content" as const,
  page: {},
  version: "0.1.0",
  content: srcs.map((src) => ({ type: "image" as const, src, alt: "" })),
})

describe("extractAssetFolders", () => {
  it("finds relative paths, absolute URLs and prose hrefs once each", () => {
    // Arrange
    const content = {
      image: `/1/${UUID_A}/a.png`,
      meta: `https://assets.example.com/1/${UUID_A}/a.webp`,
      prose: { marks: [{ attrs: { href: `/1/${UUID_B}/file.pdf` } }] },
    }

    // Act
    const folders = extractAssetFolders(content, 1)

    // Assert
    expect(folders).toEqual([`1/${UUID_A}/`, `1/${UUID_B}/`])
  })

  it("ignores other sites' paths and non-UUID folders", () => {
    // Arrange
    const content = { a: `/2/${UUID_A}/a.png`, b: "/1/not-a-uuid/b.png" }

    // Act
    const folders = extractAssetFolders(content, 1)

    // Assert
    expect(folders).toEqual([])
  })
})

describe("syncDraftAssetLinks via updateBlobById", () => {
  let siteId: number
  let pageId: string

  const insertAsset = async (
    uuid: string,
    status: AssetStatus = AssetStatus.UPLOADED,
    targetSiteId = siteId,
  ) =>
    db
      .insertInto("Asset")
      .values({
        siteId: targetSiteId,
        s3Key: `${targetSiteId}/${uuid}/image.png`,
        status,
      })
      .returningAll()
      .executeTakeFirstOrThrow()

  const save = (content: ReturnType<typeof pageContent>) =>
    db.transaction().execute((tx) =>
      updateBlobById(tx, {
        pageId: Number(pageId),
        siteId,
        content,
        gb: mockGrowthBook,
      }),
    )

  const linksOf = (assetId: string) =>
    db
      .selectFrom("AssetLink")
      .where("assetId", "=", assetId)
      .selectAll()
      .execute()

  const assetById = (id: string) =>
    db
      .selectFrom("Asset")
      .where("id", "=", id)
      .selectAll()
      .executeTakeFirstOrThrow()

  beforeEach(async () => {
    await resetTables("AssetLink", "Asset", "Resource", "Site")
    const { site, page } = await setupPageResource({
      resourceType: ResourceType.Page,
    })
    siteId = site.id
    pageId = page.id
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      true,
    )
  })

  afterEach(() => {
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
  })

  it("changes nothing with the asset registry switched off", async () => {
    // Arrange
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      false,
    )
    const asset = await insertAsset(UUID_A, AssetStatus.PENDING_UPLOAD)

    // Act
    await save(pageContent(`/${siteId}/${UUID_A}/image.png`))

    // Assert
    expect(await linksOf(asset.id)).toEqual([])
    expect((await assetById(asset.id)).status).toBe(AssetStatus.PENDING_UPLOAD)
  })

  it("marks the replacement used and keeps the replaced upload unused", async () => {
    // Arrange: both uploaded on this page, as the upload flow links them
    const [assetA, assetB] = [
      await insertAsset(UUID_A),
      await insertAsset(UUID_B),
    ]
    await db
      .insertInto("AssetLink")
      .values(
        [assetA, assetB].map(({ id }) => ({
          assetId: id,
          resourceId: pageId,
          source: AssetLinkSource.RESOURCE,
        })),
      )
      .execute()

    // Act
    await save(pageContent(`/${siteId}/${UUID_B}/image.png`))

    // Assert
    expect(await linksOf(assetA.id)).toMatchObject([{ usedInDraft: false }])
    expect(await linksOf(assetB.id)).toMatchObject([{ usedInDraft: true }])
  })

  it("starts the clock when the last reference goes and clears it when it returns", async () => {
    // Arrange
    const asset = await insertAsset(UUID_A)
    const withAsset = pageContent(`/${siteId}/${UUID_A}/image.png`)
    await save(withAsset)
    expect((await assetById(asset.id)).unreferencedAt).toBeNull()

    // Act: remove the reference
    await save(pageContent())

    // Assert
    expect(await linksOf(asset.id)).toMatchObject([{ usedInDraft: false }])
    expect((await assetById(asset.id)).unreferencedAt).not.toBeNull()

    // Act: add it back
    await save(withAsset)

    // Assert
    expect(await linksOf(asset.id)).toMatchObject([{ usedInDraft: true }])
    expect((await assetById(asset.id)).unreferencedAt).toBeNull()
  })

  it("keeps an earlier clock start on later saves that still omit the asset", async () => {
    // Arrange
    const startedAt = new Date("2026-01-01T00:00:00Z")
    const asset = await insertAsset(UUID_A)
    await save(pageContent(`/${siteId}/${UUID_A}/image.png`))
    await db
      .updateTable("AssetLink")
      .set({ usedInDraft: false })
      .where("assetId", "=", asset.id)
      .execute()
    await db
      .updateTable("Asset")
      .set({ unreferencedAt: startedAt })
      .where("id", "=", asset.id)
      .execute()

    // Act
    await save(pageContent())

    // Assert
    expect((await assetById(asset.id)).unreferencedAt).toEqual(startedAt)
  })

  it("keeps published usage when the draft drops the asset", async () => {
    // Arrange
    const asset = await insertAsset(UUID_A)
    await db
      .insertInto("AssetLink")
      .values({
        assetId: asset.id,
        resourceId: pageId,
        source: AssetLinkSource.RESOURCE,
        usedInDraft: true,
        usedInPublished: true,
      })
      .execute()

    // Act
    await save(pageContent())

    // Assert
    expect(await linksOf(asset.id)).toMatchObject([
      { usedInDraft: false, usedInPublished: true },
    ])
    expect((await assetById(asset.id)).unreferencedAt).toBeNull()
  })

  it("links an asset pasted from elsewhere and completes a pending upload", async () => {
    // Arrange: registered with no link to this page
    const asset = await insertAsset(UUID_A, AssetStatus.PENDING_UPLOAD)

    // Act: referenced through an absolute assets-domain URL
    await save(
      pageContent(`https://assets.example.com/${siteId}/${UUID_A}/image.webp`),
    )

    // Assert
    expect(await linksOf(asset.id)).toMatchObject([
      {
        resourceId: pageId,
        source: AssetLinkSource.RESOURCE,
        usedInDraft: true,
        usedInPublished: false,
      },
    ])
    expect(await assetById(asset.id)).toMatchObject({
      status: AssetStatus.UPLOADED,
      unreferencedAt: null,
    })
  })

  it("ignores another site's asset and unregistered paths", async () => {
    // Arrange
    const { site: otherSite } = await setupSite()
    const otherAsset = await insertAsset(
      UUID_A,
      AssetStatus.UPLOADED,
      otherSite.id,
    )

    // Act
    await save(
      pageContent(
        `/${otherSite.id}/${UUID_A}/image.png`,
        `/${siteId}/${UUID_B}/legacy.png`,
      ),
    )

    // Assert
    expect(await linksOf(otherAsset.id)).toEqual([])
    expect(await db.selectFrom("AssetLink").selectAll().execute()).toEqual([])
  })
})

describe("asset usage across publish and unpublish", () => {
  const logger = createBaseLogger({ path: "assetUsage.service.test" })
  let siteId: number
  let pageId: string
  let userId: string
  let assetId: string

  const withAsset = () => pageContent(`/${siteId}/${UUID_A}/image.png`)

  const save = (content: ReturnType<typeof pageContent>) =>
    db.transaction().execute((tx) =>
      updateBlobById(tx, {
        pageId: Number(pageId),
        siteId,
        content,
        gb: mockGrowthBook,
      }),
    )

  const publish = () =>
    publishPageResource({
      logger,
      gb: mockGrowthBook,
      siteId,
      resourceId: pageId,
      userId,
    })

  const unpublish = () =>
    unpublishPageResource({
      logger,
      gb: mockGrowthBook,
      siteId,
      resourceId: pageId,
      userId,
    })

  const usage = async () => {
    const link = await db
      .selectFrom("AssetLink")
      .where("assetId", "=", assetId)
      .select(["usedInDraft", "usedInPublished"])
      .executeTakeFirstOrThrow()
    const { unreferencedAt } = await db
      .selectFrom("Asset")
      .where("id", "=", assetId)
      .select("unreferencedAt")
      .executeTakeFirstOrThrow()
    return { ...link, isUnreferenced: unreferencedAt !== null }
  }

  beforeEach(async () => {
    await resetTables("AssetLink", "Asset", "Version", "Resource", "Site")
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      true,
    )
    const user = await setupUser({})
    userId = user.id
    const { site, page } = await setupPageResource({
      resourceType: ResourceType.Page,
    })
    siteId = site.id
    pageId = page.id
    const asset = await db
      .insertInto("Asset")
      .values({
        siteId,
        s3Key: `${siteId}/${UUID_A}/image.png`,
        status: AssetStatus.UPLOADED,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
    assetId = asset.id
    await save(withAsset())
  })

  afterEach(() => {
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
  })

  it("moves draft usage to published usage on publish", async () => {
    // Act
    await publish()

    // Assert
    expect(await usage()).toEqual({
      usedInDraft: false,
      usedInPublished: true,
      isUnreferenced: false,
    })
  })

  it("keeps the live page's usage when the next draft drops the asset", async () => {
    // Arrange: saved with the asset in beforeEach, then published
    await publish()

    // Act
    await save(pageContent())

    // Assert
    expect(await usage()).toEqual({
      usedInDraft: false,
      usedInPublished: true,
      isUnreferenced: false,
    })
  })

  it("drops published usage when a republished draft no longer uses the asset", async () => {
    // Arrange
    await publish()
    await save(pageContent())

    // Act
    await publish()

    // Assert
    expect(await usage()).toEqual({
      usedInDraft: false,
      usedInPublished: false,
      isUnreferenced: true,
    })
  })

  it("carries published usage into the cloned draft on unpublish", async () => {
    // Arrange
    await publish()

    // Act
    await unpublish()

    // Assert
    expect(await usage()).toEqual({
      usedInDraft: true,
      usedInPublished: false,
      isUnreferenced: false,
    })
  })

  it("keeps an existing draft's usage on unpublish", async () => {
    // Arrange: the pending draft no longer uses the asset
    await publish()
    await save(pageContent())

    // Act
    await unpublish()

    // Assert
    expect(await usage()).toEqual({
      usedInDraft: false,
      usedInPublished: false,
      isUnreferenced: true,
    })
  })

  it("leaves usage alone with the asset registry switched off", async () => {
    // Arrange
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      false,
    )

    // Act
    await publish()

    // Assert
    expect(await usage()).toEqual({
      usedInDraft: true,
      usedInPublished: false,
      isUnreferenced: false,
    })
  })
})

describe("syncSiteWideAssetLinks", () => {
  let siteId: number

  const insertAsset = async (uuid: string, targetSiteId = siteId) =>
    db
      .insertInto("Asset")
      .values({
        siteId: targetSiteId,
        s3Key: `${targetSiteId}/${uuid}/logo.png`,
        status: AssetStatus.UPLOADED,
      })
      .returningAll()
      .executeTakeFirstOrThrow()

  const saveSource = (
    source: SiteWideAssetSource,
    content: unknown,
    targetSiteId = siteId,
  ) =>
    db.transaction().execute((tx) =>
      syncSiteWideAssetLinks(tx, {
        gb: mockGrowthBook,
        siteId: targetSiteId,
        source,
        content,
      }),
    )

  const linksOf = (assetId: string) =>
    db
      .selectFrom("AssetLink")
      .where("assetId", "=", assetId)
      .select(["source", "resourceId", "usedInDraft", "usedInPublished"])
      .orderBy("source")
      .execute()

  beforeEach(async () => {
    await resetTables("AssetLink", "Asset", "Site")
    const { site } = await setupSite()
    siteId = site.id
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      true,
    )
  })

  afterEach(() => {
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
  })

  it("publishes the new logo, releases the old one and never duplicates links", async () => {
    // Arrange
    const [oldLogo, newLogo] = [
      await insertAsset(UUID_A),
      await insertAsset(UUID_B),
    ]
    await saveSource(AssetLinkSource.SITE_CONFIG, {
      logoUrl: `/${siteId}/${UUID_A}/logo.png`,
    })
    const replaced = { logoUrl: `/${siteId}/${UUID_B}/logo.png` }

    // Act: the same save twice
    await saveSource(AssetLinkSource.SITE_CONFIG, replaced)
    await saveSource(AssetLinkSource.SITE_CONFIG, replaced)

    // Assert
    expect(await linksOf(oldLogo.id)).toEqual([
      {
        source: AssetLinkSource.SITE_CONFIG,
        resourceId: null,
        usedInDraft: false,
        usedInPublished: false,
      },
    ])
    expect(await linksOf(newLogo.id)).toEqual([
      {
        source: AssetLinkSource.SITE_CONFIG,
        resourceId: null,
        usedInDraft: false,
        usedInPublished: true,
      },
    ])
    const assets = await db
      .selectFrom("Asset")
      .select(["id", "unreferencedAt"])
      .orderBy("id")
      .execute()
    expect(assets.map(({ unreferencedAt }) => unreferencedAt !== null)).toEqual(
      [true, false],
    )
  })

  it("keeps one source's usage when another source drops the asset", async () => {
    // Arrange
    const asset = await insertAsset(UUID_A)
    const content = { logo: `/${siteId}/${UUID_A}/logo.png` }
    await saveSource(AssetLinkSource.SITE_CONFIG, content)
    await saveSource(AssetLinkSource.NAVBAR, content)

    // Act
    await saveSource(AssetLinkSource.NAVBAR, {})

    // Assert
    expect(await linksOf(asset.id)).toMatchObject([
      { source: AssetLinkSource.SITE_CONFIG, usedInPublished: true },
      { source: AssetLinkSource.NAVBAR, usedInPublished: false },
    ])
  })

  it("leaves another site's site-wide usage alone", async () => {
    // Arrange
    const { site: otherSite } = await setupSite()
    const otherLogo = await insertAsset(UUID_A, otherSite.id)
    await saveSource(
      AssetLinkSource.FOOTER,
      { logo: `/${otherSite.id}/${UUID_A}/logo.png` },
      otherSite.id,
    )

    // Act
    await saveSource(AssetLinkSource.FOOTER, {})

    // Assert
    expect(await linksOf(otherLogo.id)).toMatchObject([
      { source: AssetLinkSource.FOOTER, usedInPublished: true },
    ])
  })

  it("changes nothing with the asset registry switched off", async () => {
    // Arrange
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      false,
    )
    const asset = await insertAsset(UUID_A)

    // Act
    await saveSource(AssetLinkSource.SITE_CONFIG, {
      logoUrl: `/${siteId}/${UUID_A}/logo.png`,
    })

    // Assert
    expect(await linksOf(asset.id)).toEqual([])
  })
})

describe("deleting a resource while another resource saves", () => {
  it("starts the clock when both drop an asset's last usages at once", async () => {
    // Arrange: pages A and B both use the asset
    await resetTables("AssetLink", "Asset", "Resource", "Site")
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      true,
    )
    const { site, page: pageA } = await setupPageResource({
      resourceType: ResourceType.Page,
    })
    const { page: pageB } = await setupPageResource({
      siteId: site.id,
      resourceType: ResourceType.Page,
      permalink: "page-b",
    })
    const asset = await db
      .insertInto("Asset")
      .values({
        siteId: site.id,
        s3Key: `${site.id}/${UUID_A}/image.png`,
        status: AssetStatus.UPLOADED,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
    const save = (pageId: string, content: ReturnType<typeof pageContent>) =>
      db.transaction().execute((tx) =>
        updateBlobById(tx, {
          pageId: Number(pageId),
          siteId: site.id,
          content,
          gb: mockGrowthBook,
        }),
      )
    const withAsset = pageContent(`/${site.id}/${UUID_A}/image.png`)
    await save(pageA.id, withAsset)
    await save(pageB.id, withAsset)

    let releaseDelete = () => {}
    const deleteHeld = new Promise<void>((resolve) => {
      releaseDelete = resolve
    })
    let markDeleteRan = () => {}
    const deleteRan = new Promise<void>((resolve) => {
      markDeleteRan = resolve
    })

    // Act: A's links are deleted but not committed while B saves without
    // the asset
    const deleting = db.transaction().execute(async (tx) => {
      await deleteAssetLinksForResourceTree(tx, {
        siteId: site.id,
        resourceIds: [pageA.id],
      })
      markDeleteRan()
      await deleteHeld
    })
    let saving: Promise<unknown> = Promise.resolve()
    try {
      await deleteRan

      // Assert: the open delete holds the asset's lock
      await expect(
        db
          .selectFrom("Asset")
          .where("id", "=", asset.id)
          .forUpdate()
          .noWait()
          .select("id")
          .execute(),
      ).rejects.toMatchObject({ code: PG_LOCK_NOT_AVAILABLE })

      saving = save(pageB.id, pageContent())
      // Give B the chance to finish ahead of A if nothing serialises them
      await new Promise((resolve) => setTimeout(resolve, 200))
    } finally {
      releaseDelete()
    }
    await Promise.all([deleting, saving])

    // Assert
    const { unreferencedAt } = await db
      .selectFrom("Asset")
      .where("id", "=", asset.id)
      .select("unreferencedAt")
      .executeTakeFirstOrThrow()
    expect(unreferencedAt).not.toBeNull()
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
  })
})

describe("deleting a folder while a page inside it is edited", () => {
  // Resolves once some connection is blocked on a lock
  const waitForLockWait = async () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const waiting = await db
        .selectFrom("pg_stat_activity" as never)
        .where("wait_event_type" as never, "=", "Lock" as never)
        .select((eb) => eb.fn.countAll<string>().as("count"))
        .executeTakeFirstOrThrow()
      if (Number(waiting.count) > 0) return
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    throw new Error("No transaction ever waited on a lock")
  }

  it("takes the page lock before any asset lock, so the two never deadlock", async () => {
    // Arrange: a page in the folder uses the asset
    await resetTables("AssetLink", "Asset", "Resource", "Site")
    applyGrowthBookOverride(
      mockGrowthBook,
      IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
      true,
    )
    const { site, folder } = await setupFolder()
    const { page } = await setupPageResource({
      siteId: site.id,
      parentId: folder.id,
      resourceType: ResourceType.Page,
    })
    const asset = await db
      .insertInto("Asset")
      .values({
        siteId: site.id,
        s3Key: `${site.id}/${UUID_A}/image.png`,
        status: AssetStatus.UPLOADED,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
    await db.transaction().execute((tx) =>
      updateBlobById(tx, {
        pageId: Number(page.id),
        siteId: site.id,
        content: pageContent(`/${site.id}/${UUID_A}/image.png`),
        gb: mockGrowthBook,
      }),
    )

    let releaseEdit = () => {}
    const editHeld = new Promise<void>((resolve) => {
      releaseEdit = resolve
    })
    let markEditLocked = () => {}
    const editLocked = new Promise<void>((resolve) => {
      markEditLocked = resolve
    })

    // Act: an edit holds the page row, as updateMeta does, before its sync
    // locks the asset
    const editing = db.transaction().execute(async (tx) => {
      await tx
        .selectFrom("Resource")
        .where("id", "=", page.id)
        .forUpdate()
        .select("id")
        .execute()
      markEditLocked()
      await editHeld
      await lockAssets(tx, [asset.id])
    })
    await editLocked
    const deleting = db.transaction().execute(async (tx) => {
      await deleteAssetLinksForResourceTree(tx, {
        siteId: site.id,
        resourceIds: [folder.id],
      })
      await tx.deleteFrom("Resource").where("id", "=", folder.id).execute()
    })

    try {
      await waitForLockWait()

      // Assert: the blocked delete holds no asset lock the edit will need
      await expect(
        db
          .selectFrom("Asset")
          .where("id", "=", asset.id)
          .forUpdate()
          .noWait()
          .select("id")
          .execute(),
      ).resolves.toHaveLength(1)
    } finally {
      releaseEdit()
    }

    // Assert: both commit
    await expect(Promise.all([editing, deleting])).resolves.toBeDefined()
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
  })
})

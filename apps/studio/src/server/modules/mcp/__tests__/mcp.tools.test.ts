import type { IsomerSchema } from "@opengovsg/isomer-components"
import { Client } from "@modelcontextprotocol/client"
import { InMemoryTransport } from "@modelcontextprotocol/server"
import { resetTables } from "tests/integration/helpers/db"
import {
  setupCollection,
  setupEditorPermissions,
  setupFolder,
  setupPageResource,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { ResourceState } from "~prisma/generated/generatedEnums"

import type { User } from "../../database"
import type { McpPrincipal } from "../mcp.auth"
import { db, jsonb } from "../../database"
import { getPageRevision } from "../../page/page.service"
import { createFolderIndexPage } from "../../page/page.service"
import { getBlobOfResource } from "../../resource/resource.service"
import { PAGE_BLOB, SEARCH_PAGE_BLOB } from "../../site/constants"
import { getComponentExample } from "../mcp.components"
import { CONTENT_PAGE_EXAMPLE, createStudioMcpServer } from "../mcp.tools"

const connect = async (principal: McpPrincipal) => {
  const server = createStudioMcpServer(principal)
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair()
  await server.connect(serverTransport)
  const client = new Client({ name: "test", version: "1.0.0" })
  await client.connect(clientTransport)
  return client
}

const callTool = async (
  principal: McpPrincipal,
  name: string,
  args: Record<string, unknown> = {},
) => {
  const client = await connect(principal)
  const result = await client.callTool({ name, arguments: args })
  const [first] = result.content as { type: "text"; text: string }[]
  return {
    isError: result.isError === true,
    text: first?.text ?? "",
    json: () => JSON.parse(first?.text ?? "null") as unknown,
  }
}

describe("mcp.tools", () => {
  let user: User

  const principalFor = (): McpPrincipal => ({
    user: { id: user.id, email: user.email, name: user.name },
    clientId: "https://claude.ai/oauth/claude-code-client-metadata",
    sessionId: "session",
  })

  beforeEach(async () => {
    await resetTables(
      "AuditLog",
      "ResourcePermission",
      "Blob",
      "Version",
      "Resource",
      "Site",
      "User",
    )
    user = await setupUser({ email: "editor@mock.com", isDeleted: false })
  })

  describe("list_sites", () => {
    it("lists only sites the user has a role on", async () => {
      // Arrange
      const { site: withRole } = await setupSite()
      await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: withRole.id })

      // Act
      const result = await callTool(principalFor(), "list_sites")

      // Assert
      expect(result.json()).toEqual([
        expect.objectContaining({ siteId: withRole.id, role: "Editor" }),
      ])
    })
  })

  describe("list_folder", () => {
    it("lists the homepage at the root, and each folder's index page and live status", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { page: homepage } = await setupPageResource({
        resourceType: "RootPage",
        siteId: site.id,
      })
      const { folder } = await setupFolder({ siteId: site.id })
      const { page: indexPage } = await setupPageResource({
        resourceType: "IndexPage",
        siteId: site.id,
        parentId: folder.id,
        state: ResourceState.Published,
        userId: user.id,
      })

      // Act
      const result = await callTool(principalFor(), "list_folder", {
        siteId: site.id,
      })

      // Assert
      const { items } = result.json() as { items: unknown[] }
      expect(items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: Number(homepage.id),
            type: "RootPage",
            permalink: "/",
          }),
          expect.objectContaining({
            id: Number(folder.id),
            indexPageId: Number(indexPage.id),
            isPublished: true,
          }),
        ]),
      )
    })

    it("returns each item's full permalink", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { folder } = await setupFolder({
        siteId: site.id,
        permalink: "grants",
      })
      await setupPageResource({
        resourceType: "Page",
        siteId: site.id,
        parentId: folder.id,
        permalink: "apply",
      })

      // Act
      const result = await callTool(principalFor(), "list_folder", {
        siteId: site.id,
        folderId: Number(folder.id),
      })

      // Assert
      expect(result.json()).toMatchObject({
        items: [{ permalink: "/grants/apply" }],
      })
    })

    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = await callTool(principalFor(), "list_folder", {
        siteId: site.id,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permissions/)
    })
  })

  describe("search_pages", () => {
    it("returns numeric IDs and count, including the homepage", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { page: homepage } = await setupPageResource({
        resourceType: "RootPage",
        siteId: site.id,
        title: "Grants hub",
      })
      const { page } = await setupPageResource({
        resourceType: "Page",
        siteId: site.id,
        title: "Grants",
      })

      // Act
      const result = await callTool(principalFor(), "search_pages", {
        siteId: site.id,
        query: "grants",
      })

      // Assert
      const { totalCount, resources } = result.json() as {
        totalCount: unknown
        resources: { id: unknown }[]
      }
      expect(totalCount).toBe(2)
      expect(resources.map(({ id }) => id).sort()).toEqual(
        [Number(homepage.id), Number(page.id)].sort(),
      )
    })

    it("returns a landing page at its folder's public path", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { folder } = await setupFolder({
        siteId: site.id,
        permalink: "grants",
        title: "Grants",
      })
      const { page: indexPage } = await setupPageResource({
        resourceType: "IndexPage",
        siteId: site.id,
        parentId: folder.id,
        title: "Grants",
      })

      // Act
      const result = await callTool(principalFor(), "search_pages", {
        siteId: site.id,
        query: "grants",
      })

      // Assert
      const { resources } = result.json() as {
        resources: { id: number; fullPermalink: string }[]
      }
      expect(resources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: Number(indexPage.id),
            fullPermalink: "/grants",
          }),
          expect.objectContaining({
            id: Number(folder.id),
            fullPermalink: "/grants",
          }),
        ]),
      )
    })

    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = await callTool(principalFor(), "search_pages", {
        siteId: site.id,
        query: "grants",
      })

      // Assert
      expect(result.isError).toBe(true)
    })
  })

  describe("get_page", () => {
    it("returns the draft with the revision update_page expects", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const blob = await getBlobOfResource({ db, resourceId: page.id })

      // Act
      const result = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      expect(result.isError).toBe(false)
      expect(result.json()).toMatchObject({
        pageId: Number(page.id),
        revision: getPageRevision(blob.content),
        content: blob.content,
      })
    })

    it("says a draft-only page is not published, without claiming it never was", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
        view: "published",
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toBe("This page is not published")
    })

    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })

      // Act
      const result = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permissions/)
    })
  })
  describe("create_page", () => {
    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        title: "How to apply",
        permalink: "how-to-apply",
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permissions/)
    })

    it("creates a draft page and audits it as an MCP change", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
      })

      // Assert
      expect(result.isError).toBe(false)
      const { pageId } = result.json() as { pageId: number }
      const audit = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "ResourceCreate")
        .select("metadata")
        .executeTakeFirstOrThrow()
      expect(audit.metadata).toMatchObject({
        via: "mcp",
        mcpClientId: "https://claude.ai/oauth/claude-code-client-metadata",
        mcpSessionId: "session",
      })
      expect(pageId).toBeGreaterThan(0)
    })
  })

  describe("create_page in a collection", () => {
    it("refuses a collection as the folder", async () => {
      // Arrange
      const { site, collection } = await setupCollection()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(collection.id),
        title: "How to apply",
        permalink: "how-to-apply",
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/not a folder/)
    })
  })

  describe("create_page with initial content", () => {
    // The example in the tool description doubles as the fixture, so it
    // cannot drift from the schema unnoticed.
    const initialContent = CONTENT_PAGE_EXAMPLE

    it("saves the content and returns the revision update_page expects", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const principal = principalFor()

      // Act
      const created = await callTool(principal, "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
        content: initialContent,
      })
      const { pageId, revision } = created.json() as {
        pageId: number
        revision: string
      }
      const read = await callTool(principal, "get_page", {
        siteId: site.id,
        pageId,
      })

      // Assert
      expect(created.isError).toBe(false)
      expect(read.json()).toMatchObject({ content: initialContent, revision })
    })

    it("refuses invalid content without creating a page", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        title: "How to apply",
        permalink: "how-to-apply",
        content: { layout: "content" },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Invalid page content/)
      const pages = await db
        .selectFrom("Resource")
        .where("siteId", "=", site.id)
        .where("permalink", "=", "how-to-apply")
        .select("id")
        .execute()
      expect(pages).toEqual([])
    })

    it("refuses a block the content layout does not offer", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
        content: {
          ...CONTENT_PAGE_EXAMPLE,
          content: [PAGE_BLOB.content[0], ...CONTENT_PAGE_EXAMPLE.content],
        },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Not available on content pages: hero/)
    })

    it("refuses a layout other than content", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "Search",
        permalink: "search-2",
        content: SEARCH_PAGE_BLOB,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/content layout/)
    })
  })

  describe("page building guidance", () => {
    it("tells agents how Isomer pages work when they connect", async () => {
      // Act
      const client = await connect(principalFor())

      // Assert
      const instructions = client.getInstructions()
      expect(instructions).toMatch(/list_components/)
      // Studio's editor offers heading levels 2 to 5 only.
      expect(instructions).toMatch(/levels 2 to 5/)
      // Only site admins can create at the root.
      expect(instructions).toMatch(/folderId/)
      expect(instructions).toMatch(/layout get_page returns/)
    })

    it("lists the homepage's blocks, which update_page can save", async () => {
      // Act
      const result = await callTool(principalFor(), "list_components", {
        layout: "homepage",
      })

      // Assert
      expect(result.isError).toBe(false)
      const { components } = result.json() as { components: { type: string }[] }
      expect(components.map(({ type }) => type)).toContain("collectionblock")
    })

    it("offers no blocks for a collection page, whose layout shows none", async () => {
      // Act
      const result = await callTool(principalFor(), "list_components", {
        layout: "collection",
      })

      // Assert
      expect(result.json()).toMatchObject({ components: [] })
    })

    it("refuses a block the layout does not allow, naming the allowed ones", async () => {
      // Act
      const result = await callTool(principalFor(), "get_component_schema", {
        types: ["prose", "hero"],
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Not available on content pages: hero/)
      expect(result.text).toMatch(/callout/)
    })
  })

  describe("update_page", () => {
    const setupEditablePage = async () => {
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: Record<string, unknown>
      }
      return { page, site, revision, content }
    }

    it("saves the draft and returns a new revision", async () => {
      // Arrange
      const { page, site, revision, content } = await setupEditablePage()
      const edited = { ...content, content: [] }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: edited,
      })

      // Assert
      expect(result.isError).toBe(false)
      expect(result.json()).toMatchObject({ pageId: Number(page.id) })
      const saved = await getBlobOfResource({ db, resourceId: page.id })
      expect(saved.content.content).toEqual([])
    })

    it("refuses a stale revision", async () => {
      // Arrange
      const { page, site, content } = await setupEditablePage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision: "stale",
        content,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/changed since/)
    })

    it("refuses content that fails the page schema", async () => {
      // Arrange
      const { page, site, revision } = await setupEditablePage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { layout: "content" },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Invalid page content/)
    })

    const setupHomepage = async () => {
      const blob = await db
        .insertInto("Blob")
        .values({ content: jsonb(PAGE_BLOB) })
        .returning("id")
        .executeTakeFirstOrThrow()
      const { page, site } = await setupPageResource({
        resourceType: "RootPage",
        blobId: blob.id,
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: typeof PAGE_BLOB
      }
      return { page, site, revision, content }
    }

    // A draft as the JSON editor or an older Studio may have left it.
    const setupPageWithContent = async (
      resourceType: "Page" | "IndexPage",
      pageContent: IsomerSchema,
    ) => {
      const blob = await db
        .insertInto("Blob")
        .values({ content: jsonb(pageContent) })
        .returning("id")
        .executeTakeFirstOrThrow()
      const { page, site } = await setupPageResource({
        resourceType,
        blobId: blob.id,
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: { content: { type: string; isHidden?: boolean }[] }
      }
      return { page, site, revision, content }
    }

    const save = (
      {
        page,
        site,
        revision,
      }: { page: { id: string }; site: { id: number }; revision: string },
      content: unknown,
    ) =>
      callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content,
      })

    describe("with the editor's block rules", () => {
      const hero = PAGE_BLOB.content[0]
      const indexPage = createFolderIndexPage("Grants")

      it("keeps a block the layout no longer offers, as the editor does", async () => {
        // Arrange
        const setup = await setupPageWithContent("Page", {
          ...CONTENT_PAGE_EXAMPLE,
          content: [hero, ...CONTENT_PAGE_EXAMPLE.content],
        } as IsomerSchema)

        // Act
        const result = await save(setup, setup.content)

        // Assert
        expect(result.isError).toBe(false)
      })

      it("refuses adding another block the layout does not offer", async () => {
        // Arrange
        const setup = await setupPageWithContent("Page", {
          ...CONTENT_PAGE_EXAMPLE,
          content: [hero, ...CONTENT_PAGE_EXAMPLE.content],
        } as IsomerSchema)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: [...setup.content.content, hero],
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/Not available on content pages: hero/)
      })

      it("refuses a second child pages block", async () => {
        // Arrange
        const setup = await setupPageWithContent("IndexPage", indexPage)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: [
            ...setup.content.content,
            getComponentExample("childrenpages"),
          ],
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/only one childrenpages block/)
      })

      it("refuses removing the child pages block, which is hidden instead", async () => {
        // Arrange
        const setup = await setupPageWithContent("IndexPage", indexPage)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: setup.content.content.filter(
            ({ type }) => type !== "childrenpages",
          ),
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/isHidden/)
      })

      it("saves the child pages block hidden", async () => {
        // Arrange
        const setup = await setupPageWithContent("IndexPage", indexPage)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: setup.content.content.map((block) =>
            block.type === "childrenpages"
              ? { ...block, isHidden: true }
              : block,
          ),
        })

        // Assert
        expect(result.isError).toBe(false)
      })

      it("refuses moving the homepage hero from the top", async () => {
        // Arrange
        const setup = await setupPageWithContent("Page", PAGE_BLOB)

        // Act
        const [first, ...rest] = setup.content.content
        const result = await save(setup, {
          ...setup.content,
          content: [...rest, first],
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/hero/)
      })
    })

    it("saves a homepage draft in the homepage layout", async () => {
      // Arrange
      const { page, site, revision, content } = await setupHomepage()
      const [hero, , ...rest] = content.content
      const edited = { ...content, content: [hero, ...rest] }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: edited,
      })

      // Assert
      expect(result.isError).toBe(false)
      const saved = await getBlobOfResource({ db, resourceId: page.id })
      expect(saved.content).toMatchObject({
        layout: "homepage",
        content: edited.content,
      })
    })

    it("refuses to move the homepage off the homepage layout", async () => {
      // Arrange
      const { page, site, revision } = await setupHomepage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: CONTENT_PAGE_EXAMPLE,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/keep "homepage"/)
    })

    it("saves an index page draft", async () => {
      // Arrange
      const { page, site } = await setupPageResource({
        resourceType: "IndexPage",
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: Record<string, unknown>
      }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { ...content, content: [] },
      })

      // Assert
      expect(result.isError).toBe(false)
    })

    it("audits a save as an MCP change", async () => {
      // Arrange
      const { page, site, revision, content } = await setupEditablePage()

      // Act
      await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { ...content, content: [] },
      })

      // Assert
      const audit = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "ResourceUpdate")
        .select("metadata")
        .executeTakeFirstOrThrow()
      expect(audit.metadata).toMatchObject({
        via: "mcp",
        mcpClientId: principalFor().clientId,
        mcpSessionId: principalFor().sessionId,
      })
    })

    it("says a missing page is not found", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: 999999,
        revision: "any",
        content: CONTENT_PAGE_EXAMPLE,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toBe("Page not found")
    })

    it("refuses the root search page even after its layout is changed", async () => {
      // Arrange
      const { page, site } = await setupPageResource({
        resourceType: "Page",
        permalink: "search",
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: Record<string, unknown>
      }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/cannot be edited/)
    })

    it("refuses collection pages", async () => {
      // Arrange
      const { site, collection } = await setupCollection()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { page } = await setupPageResource({
        resourceType: "CollectionPage",
        siteId: site.id,
        parentId: collection.id,
      })

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision: "any",
        content: {},
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Only ordinary, home and index pages/)
    })

    it("refuses to change the page's layout", async () => {
      // Arrange
      const { page, site, revision, content } = await setupEditablePage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { ...content, layout: "article" },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/layout cannot change/)
    })

    it("refuses the search page", async () => {
      // Arrange
      const { page, site } = await setupEditablePage()
      await db
        .updateTable("Blob")
        .set({ content: jsonb(SEARCH_PAGE_BLOB) })
        .where("id", "=", page.draftBlobId)
        .execute()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision: getPageRevision(SEARCH_PAGE_BLOB),
        content: SEARCH_PAGE_BLOB,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/cannot be edited/)
    })
  })
})

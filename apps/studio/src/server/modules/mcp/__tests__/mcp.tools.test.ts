import { Client } from "@modelcontextprotocol/client"
import { InMemoryTransport } from "@modelcontextprotocol/server"
import { resetTables } from "tests/integration/helpers/db"
import {
  setupEditorPermissions,
  setupFolder,
  setupPageResource,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { ResourceState } from "~prisma/generated/generatedEnums"

import type { User } from "../../database"
import type { McpPrincipal } from "../mcp.auth"
import { db } from "../../database"
import { getPageRevision } from "../../page/page.service"
import { getBlobOfResource } from "../../resource/resource.service"
import { createStudioMcpServer } from "../mcp.tools"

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
})

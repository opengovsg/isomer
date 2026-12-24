import type { User } from "~/server/modules/database"
import { auth } from "tests/integration/helpers/auth"
import { resetTables } from "tests/integration/helpers/db"
import {
  applyAuthedSession,
  applySession,
  createMockRequest,
} from "tests/integration/helpers/iron-session"
import {
  setupAdminPermissions,
  setupPageResource,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { createOfflineGrowthBook } from "~/lib/growthbookOffline"
import { getLoggableInput } from "~/lib/redact-log-input"
import { db } from "~/server/modules/database"
import { createCallerFactory } from "~/server/trpc"

import { pageRouter } from "../../page/page.router"
import { aiRouter } from "../ai.router"

const { generateObject } = vi.hoisted(() => ({ generateObject: vi.fn() }))
vi.mock("~/lib/aiGateway", () => ({ aiGatewayClient: { generateObject } }))

const createCaller = createCallerFactory(aiRouter)
const createPageCaller = createCallerFactory(pageRouter)

const paragraph = (text: string) => ({
  type: "content" as const,
  node: { type: "paragraph", content: [{ type: "text", text }] },
})
const getInput = (siteId: number) => ({
  siteId,
  title: "My page",
  permalink: "my-page",
  layout: "content" as const,
  fileType: "docx" as const,
  units: [paragraph("Who can apply?"), paragraph("Anyone can.")],
})
const PLAN = {
  summary: { generated: "How to apply" },
  blocks: [{ type: "accordion", titleId: "u1", unitIds: ["u2"] }],
  altTexts: [],
  omitted: [],
}

describe("ai.router", async () => {
  let caller: ReturnType<typeof createCaller>
  let user: User
  const session = await applyAuthedSession()

  beforeEach(async () => {
    generateObject.mockReset()
    await resetTables(
      "AuditLog",
      "ResourcePermission",
      "Blob",
      "Version",
      "Resource",
      "Site",
      "User",
    )
    caller = createCaller(createMockRequest(session))
    user = await setupUser({
      userId: session.userId ?? undefined,
      email: "test@mock.com",
      isDeleted: false,
    })
    await auth(user)
  })

  describe("generatePageFromDocument", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedCaller = createCaller(createMockRequest(applySession()))

      const result = unauthedCaller.generatePageFromDocument(getInput(1))

      await expect(result).rejects.toMatchObject({ code: "UNAUTHORIZED" })
    })

    it("should throw 403 without permission to create pages", async () => {
      const { site } = await setupSite()

      const result = caller.generatePageFromDocument(getInput(site.id))

      await expect(result).rejects.toMatchObject({ code: "FORBIDDEN" })
      expect(generateObject).not.toHaveBeenCalled()
    })

    it("should throw 403 for a site that isn't in the feature flag", async () => {
      const { site } = await setupSite()
      await setupAdminPermissions({ userId: user.id, siteId: site.id })
      const gb = createOfflineGrowthBook()
      gb.setForcedFeatures(new Map())
      const flaggedOff = createCaller({ ...createMockRequest(session), gb })

      const result = flaggedOff.generatePageFromDocument(getInput(site.id))

      await expect(result).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "Creating pages from documents isn't available here",
      })
      expect(generateObject).not.toHaveBeenCalled()
    })

    it("should throw 409 for a taken URL before calling the model", async () => {
      const { site } = await setupPageResource({
        resourceType: "Page",
        permalink: "my-page",
      })
      await setupAdminPermissions({ userId: user.id, siteId: site.id })

      const result = caller.generatePageFromDocument(getInput(site.id))

      await expect(result).rejects.toMatchObject({ code: "CONFLICT" })
      expect(generateObject).not.toHaveBeenCalled()
    })

    it("should generate content that createPage accepts", async () => {
      const { site } = await setupSite()
      await setupAdminPermissions({ userId: user.id, siteId: site.id })
      generateObject.mockResolvedValue({ object: PLAN, finishReason: "stop" })

      const { content, reviewItems } = await caller.generatePageFromDocument(
        getInput(site.id),
      )
      const before = await db.selectFrom("Resource").selectAll().execute()
      const pageCaller = createPageCaller(createMockRequest(session))
      const { pageId } = await pageCaller.createPage({
        siteId: site.id,
        title: "My page",
        permalink: "my-page",
        layout: "content",
        content: JSON.stringify(content),
      })

      expect(reviewItems).toEqual([{ type: "aiSummary" }])
      expect(before).toEqual([])
      const blob = await db
        .selectFrom("Blob")
        .innerJoin("Resource", "Resource.draftBlobId", "Blob.id")
        .where("Resource.id", "=", pageId)
        .select("Blob.content")
        .executeTakeFirstOrThrow()
      expect(blob.content).toEqual(content)
      expect(blob.content.content).toMatchObject([
        { type: "accordion", summary: "Who can apply?" },
      ])
    })

    it.each([
      [
        "returns nothing usable",
        () => ({ object: null, finishReason: "stop" }),
        2,
      ],
      ["is cut off", () => ({ object: null, finishReason: "length" }), 1],
      [
        "fails",
        () => {
          throw new Error("provider is down")
        },
        2,
      ],
    ])(
      "should add the document as plain text if the model %s",
      async (_, respond, calls) => {
        const { site } = await setupSite()
        await setupAdminPermissions({ userId: user.id, siteId: site.id })
        generateObject.mockImplementation(() => Promise.resolve(respond()))

        const { content, reviewItems } = await caller.generatePageFromDocument(
          getInput(site.id),
        )

        expect(generateObject).toHaveBeenCalledTimes(calls)
        expect(reviewItems).toContainEqual({ type: "pageAsText" })
        expect(content.content).toMatchObject([{ type: "prose" }])
      },
    )

    it("should keep the document out of the logs", () => {
      const logged = getLoggableInput(
        "ai.generatePageFromDocument",
        getInput(1),
      )

      expect(JSON.stringify(logged)).not.toContain("Anyone")
    })
  })

  describe("createPage with content", () => {
    const page = {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: "Summary" } },
      content: [] as unknown[],
    }

    it.each([
      ["invalid", { ...page, content: [{ type: "callout" }] }],
      ["for another layout", { ...page, layout: "index" }],
      [
        "with a block that editors can't add",
        {
          ...page,
          content: [
            { type: "iframe", title: "x", content: "<iframe></iframe>" },
          ],
        },
      ],
    ])("should reject content that is %s", async (_, content) => {
      const { site } = await setupSite()
      await setupAdminPermissions({ userId: user.id, siteId: site.id })
      const pageCaller = createPageCaller(createMockRequest(session))

      const result = pageCaller.createPage({
        siteId: site.id,
        title: "My page",
        permalink: "my-page",
        layout: "content",
        content: JSON.stringify(content),
      })

      await expect(result).rejects.toMatchObject({ code: "BAD_REQUEST" })
      expect(await db.selectFrom("Resource").selectAll().execute()).toEqual([])
    })
  })
})

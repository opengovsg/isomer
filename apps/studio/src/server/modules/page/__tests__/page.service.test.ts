import type { IsomerSchema } from "@opengovsg/isomer-components"
import { TRPCError } from "@trpc/server"
import { addDays } from "date-fns"
import { resetTables } from "tests/integration/helpers/db"
import {
  setupEditorPermissions,
  setupPageResource,
  setupUser,
} from "tests/integration/helpers/seed"

import type { User } from "../../database"
import { db } from "../../database"
import { getBlobOfResource } from "../../resource/resource.service"
import { getPageRevision, updatePageDraft } from "../page.service"

const buildContent = (text: string): IsomerSchema => ({
  layout: "content",
  page: { contentPageHeader: { summary: "", showThumbnail: false } },
  version: "0.1.0",
  content: [
    {
      type: "prose",
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    },
  ],
})

describe("page.service", () => {
  let user: User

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

  const setupEditablePage = async (
    props: Partial<Parameters<typeof setupPageResource>[0]> = {},
  ) => {
    const { page, site } = await setupPageResource({
      resourceType: "Page",
      ...props,
    })
    await setupEditorPermissions({ userId: user.id, siteId: site.id })
    const blob = await getBlobOfResource({ db, resourceId: page.id })
    return { page, revision: getPageRevision(blob.content) }
  }

  describe("updatePageDraft with expectedRevision", () => {
    it("saves and returns a new revision when the revision matches", async () => {
      // Arrange
      const { page, revision } = await setupEditablePage()

      // Act
      const result = await updatePageDraft({
        actor: user,
        siteId: page.siteId,
        pageId: Number(page.id),
        content: buildContent("agent edit"),
        expectedRevision: revision,
      })

      // Assert
      const saved = await getBlobOfResource({ db, resourceId: page.id })
      expect(saved.content).toEqual(buildContent("agent edit"))
      // jsonb reorders keys, so the revision is the stored content's hash.
      expect(result.revision).toEqual(getPageRevision(saved.content))
      expect(result.revision).not.toEqual(revision)
    })

    it("rejects a stale revision without saving", async () => {
      // Arrange
      const { page, revision } = await setupEditablePage()
      await updatePageDraft({
        actor: user,
        siteId: page.siteId,
        pageId: Number(page.id),
        content: buildContent("browser edit"),
      })

      // Act
      const result = updatePageDraft({
        actor: user,
        siteId: page.siteId,
        pageId: Number(page.id),
        content: buildContent("agent edit"),
        expectedRevision: revision,
      })

      // Assert
      await expect(result).rejects.toThrow(TRPCError)
      await expect(result).rejects.toMatchObject({ code: "CONFLICT" })
      const saved = await getBlobOfResource({ db, resourceId: page.id })
      expect(saved.content).toEqual(buildContent("browser edit"))
    })

    it("rejects a scheduled page when rejectScheduled is set", async () => {
      // Arrange
      const { page, revision } = await setupEditablePage({
        scheduledAt: addDays(new Date(), 1),
        scheduledBy: user.id,
      })

      // Act
      const result = updatePageDraft({
        actor: user,
        siteId: page.siteId,
        pageId: Number(page.id),
        content: buildContent("agent edit"),
        expectedRevision: revision,
        rejectScheduled: true,
      })

      // Assert
      await expect(result).rejects.toMatchObject({ code: "CONFLICT" })
    })
  })
})

import { TRPCError } from "@trpc/server"
import { resetTables } from "tests/integration/helpers/db"
import { setupIsomerAdmin, setupUser } from "tests/integration/helpers/seed"
import { beforeEach, describe, expect, it, vi } from "vitest"
import * as s3Lib from "~/lib/s3"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"

// algolia.ts constructs the Algolia client at module load via
// algoliasearch(env.ALGOLIA_APP_ID, env.ALGOLIA_API_KEY). Those env vars are
// not set in the test environment, so the import throws "appId is missing"
// before any test runs. Mock the whole module to prevent this.
vi.mock("~/lib/algolia")

import * as algoliaLib from "~/lib/algolia"

import {
  assertGazetteAccess,
  copyFileWithNewName,
  getPresignedPutUrl,
  removeGazetteFromAlgolia,
} from "../gazette.service"

describe("gazette.service", () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await resetTables(
      "AuditLog",
      "ResourcePermission",
      "Blob",
      "Version",
      "Resource",
      "Site",
      "IsomerAdmin",
      "User",
    )
  })

  describe("assertGazetteAccess", () => {
    it("allows a Toppan-email user", async () => {
      // Arrange / Act
      const user = await setupUser({ email: "anyone@toppannext.com" })

      // Assert
      await expect(assertGazetteAccess(user.id)).resolves.toBeUndefined()
    })

    it.each(["anyone@open.gov.sg", "anyone@imda.gov.sg"])(
      "allows a whitelisted-domain user (%s)",
      async (email) => {
        // Arrange / Act
        const user = await setupUser({ email })

        // Assert
        await expect(assertGazetteAccess(user.id)).resolves.toBeUndefined()
      },
    )

    it("allows a Core IsomerAdmin even without a Toppan email", async () => {
      // Arrange
      const user = await setupUser({ email: "admin@example.com" })

      // Act
      await setupIsomerAdmin({ userId: user.id, role: IsomerAdminRole.Core })

      // Assert
      await expect(assertGazetteAccess(user.id)).resolves.toBeUndefined()
    })

    it("allows a Migrator IsomerAdmin", async () => {
      // Arrange
      const user = await setupUser({ email: "migrator@example.com" })

      // Act
      await setupIsomerAdmin({
        userId: user.id,
        role: IsomerAdminRole.Migrator,
      })

      // Assert
      await expect(assertGazetteAccess(user.id)).resolves.toBeUndefined()
    })

    it("rejects a user who is neither Toppan nor a qualifying admin", async () => {
      // Arrange / Act
      const user = await setupUser({ email: "user@example.com" })

      // Assert
      await expect(assertGazetteAccess(user.id)).rejects.toThrowError(
        new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have access to the gazette feature",
        }),
      )
    })

    it("throws INTERNAL_SERVER_ERROR if the user row is missing", async () => {
      // Arrange / Act / Assert
      await expect(
        assertGazetteAccess("11111111-1111-1111-1111-111111111111"),
      ).rejects.toThrowError(new TRPCError({ code: "INTERNAL_SERVER_ERROR" }))
    })
  })

  describe("copyFileWithNewName", () => {
    it("rejects a sourceKey that does not have the expected /year/cat/sub/file shape", async () => {
      // Arrange / Act / Assert
      await expect(
        copyFileWithNewName({
          sourceKey: "too/few/parts",
          newFileName: "renamed.pdf",
        }),
      ).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid source key format",
        }),
      )
    })

    it("invokes copyFile with the new key built from the sanitized filename", async () => {
      // Arrange
      const copySpy = vi.spyOn(s3Lib, "copyFile").mockResolvedValue({} as never)

      // Act
      const newKey = await copyFileWithNewName({
        sourceKey: "2026/Government Gazette/Public/original.pdf",
        newFileName: "renamed:weird*name.pdf",
      })

      // filenamify replaces disallowed characters with `-`.
      // Assert
      expect(newKey).toBe(
        "2026/Government Gazette/Public/renamed-weird-name.pdf",
      )
      expect(copySpy).toHaveBeenCalledTimes(1)

      // Arrange / Act
      const args = copySpy.mock.calls[0]![0]

      // Assert
      expect(args.SourceKey).toBe("2026/Government Gazette/Public/original.pdf")
      expect(args.DestKey).toBe(newKey)
    })
  })

  describe("getPresignedPutUrl", () => {
    it("includes Tagging in the signer call when tags are supplied", async () => {
      // Arrange
      const signedPutSpy = vi
        .spyOn(s3Lib, "generateSignedPutUrl")
        .mockResolvedValue("https://signed.example/put")

      await getPresignedPutUrl({
        key: "2026/Government Gazette/Public/notice.pdf",
        fileSize: 1234,
        tags: [{ key: "scheduledAt", value: "1700000000000" }],
      })

      // Act
      const args = signedPutSpy.mock.calls[0]![0]

      // Assert
      expect(args.Tagging).toContain("scheduledAt=1700000000000")
      expect(args.ContentLength).toBe(1234)
    })

    it("omits Tagging when no tags supplied", async () => {
      // Arrange
      const signedPutSpy = vi
        .spyOn(s3Lib, "generateSignedPutUrl")
        .mockResolvedValue("https://signed.example/put")

      await getPresignedPutUrl({
        key: "2026/Government Gazette/Public/notice.pdf",
        fileSize: 1234,
      })

      // Act
      const args = signedPutSpy.mock.calls[0]![0]

      // Assert
      expect(args.Tagging).toBeUndefined()
    })
  })

  describe("removeGazetteFromAlgolia", () => {
    it("calls deleteObjectsFromSearchIndexByFilter with a correctly-quoted objectGroup filter", async () => {
      // Arrange
      const deleteSpy = vi
        .spyOn(algoliaLib, "deleteObjectsFromSearchIndexByFilter")
        .mockResolvedValue(undefined)

      // Act
      await removeGazetteFromAlgolia(
        "/2026/Government Gazette/Public/notice-123.pdf",
      )

      // Assert
      expect(deleteSpy).toHaveBeenCalledTimes(1)
      expect(deleteSpy).toHaveBeenCalledWith(
        'objectGroup:"2026/Government Gazette/Public/notice-123.pdf"',
      )
    })

    it("throws TRPCError with PRECONDITION_FAILED when the Algolia delete rejects", async () => {
      // Arrange
      vi.spyOn(
        algoliaLib,
        "deleteObjectsFromSearchIndexByFilter",
      ).mockRejectedValue(new Error("Algolia SDK error"))

      // Act
      const act = removeGazetteFromAlgolia(
        "/2026/Government Gazette/Public/notice-123.pdf",
      )

      // Assert
      await expect(act).rejects.toThrowError(
        new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Failed to remove gazette from search index",
        }),
      )
    })
  })
})

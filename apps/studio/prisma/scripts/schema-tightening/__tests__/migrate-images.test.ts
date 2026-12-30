import { createHash } from "crypto"
import fs from "fs"
import os from "os"
import path from "path"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  findOriginal,
  getDefaultReplacement,
  readReviewedFile,
} from "../migrate-images"

// The script spaces archive requests 4 seconds apart.
const ARCHIVE_TIMEOUT_MS = 30_000

const PNG = "image/png"
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status })
const png = () =>
  new Response(new Uint8Array([137, 80, 78, 71]), {
    headers: { "content-type": PNG },
  })
const NO_CAPTURES = [["timestamp", "original"]]

// Answers each request by the first rule whose pattern its URL contains.
const stubFetch = (rules: [string, () => Response | Promise<Response>][]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      const rule = rules.find(([pattern]) => url.includes(pattern))
      return rule ? rule[1]() : Promise.reject(new Error(`unexpected ${url}`))
    }),
  )

describe("findOriginal", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it(
    "reports an image as missing only when every source says so",
    async () => {
      // Arrange
      stubFetch([
        ["web.archive.org/cdx", () => json(NO_CAPTURES)],
        ["/commits?", () => json({ message: "Not Found" }, 404)],
      ])

      // Act / Assert
      await expect(
        findOriginal("/images/a.png", ["www.agency.gov.sg"], "agency-site"),
      ).resolves.toBeUndefined()
    },
    ARCHIVE_TIMEOUT_MS,
  )

  it(
    "fails, rather than missing, when GitHub is rate limited",
    async () => {
      // Arrange
      stubFetch([
        ["web.archive.org/cdx", () => json(NO_CAPTURES)],
        ["/commits?", () => json({ message: "rate limit" }, 403)],
      ])

      // Act / Assert
      await expect(
        findOriginal("/images/a.png", ["www.agency.gov.sg"], "agency-site"),
      ).rejects.toThrow(/403/)
    },
    ARCHIVE_TIMEOUT_MS,
  )

  it(
    "fails, rather than missing, when the archive cannot answer",
    async () => {
      // Arrange
      stubFetch([
        ["web.archive.org/cdx", () => json({}, 500)],
        ["/commits?", () => json({ message: "Not Found" }, 404)],
      ])

      // Act / Assert
      await expect(
        findOriginal("/images/a.png", ["www.agency.gov.sg"], "agency-site"),
      ).rejects.toThrow(/500/)
    },
    ARCHIVE_TIMEOUT_MS,
  )

  it(
    "finds a deleted file in the repo's history",
    async () => {
      // Arrange
      stubFetch([
        ["web.archive.org/cdx", () => json(NO_CAPTURES)],
        ["/commits?", () => json([{ sha: "deleted" }, { sha: "added" }])],
        ["?ref=deleted", () => json({ message: "Not Found" }, 404)],
        ["?ref=added", png],
      ])

      // Act
      const found = await findOriginal(
        "/images/a.png",
        ["www.agency.gov.sg"],
        "agency-site",
      )

      // Assert
      expect(found?.source).toBe("repo")
      expect(found?.sourceUrl).toContain("/blob/added/images/a.png")
    },
    ARCHIVE_TIMEOUT_MS,
  )

  it(
    "treats an unreachable host as missing, then tries the archive",
    async () => {
      // Arrange
      stubFetch([
        ["web.archive.org/cdx", () => json(NO_CAPTURES)],
        ["old.agency.gov.sg", () => Promise.reject(new Error("ENOTFOUND"))],
      ])

      // Act / Assert
      await expect(
        findOriginal("https://old.agency.gov.sg/a.png", [], undefined),
      ).resolves.toBeUndefined()
    },
    ARCHIVE_TIMEOUT_MS,
  )
})

describe("getDefaultReplacement", () => {
  it("points Studio's old default images at the built-in ones", () => {
    expect(
      getDefaultReplacement("https://www.isomer.gov.sg/images/isomer-logo.svg"),
    ).toBe("/isomer-logo.svg")
    expect(
      getDefaultReplacement(
        "https://ohno.isomer.gov.sg/images/hero-banner.png",
      ),
    ).toBe("/hero-banner.png")
    expect(getDefaultReplacement("https://placehold.co/600x400")).toBe(
      "/placeholder_no_image.png",
    )
    expect(
      getDefaultReplacement("https://www.agency.gov.sg/images/logo.svg"),
    ).toBeUndefined()
  })
})

describe("readReviewedFile", () => {
  it("refuses a file that changed since it was reviewed", () => {
    // Arrange
    const file = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), "img-")),
      "a.png",
    )
    fs.writeFileSync(file, "reviewed")
    const sha256 = createHash("sha256").update("reviewed").digest("hex")

    // Act / Assert
    expect(readReviewedFile({ file, sha256 })?.toString()).toBe("reviewed")
    fs.writeFileSync(file, "replaced")
    expect(readReviewedFile({ file, sha256 })).toBeUndefined()
  })
})

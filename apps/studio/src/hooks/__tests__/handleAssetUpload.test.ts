import { afterEach, describe, expect, it, vi } from "vitest"
import { performUpload } from "~/lib/storage/client"

describe("conditional uploads", () => {
  const file = new File(["pdf"], "notice.pdf")
  const config = {
    presignedPutUrl: "https://signed.example/put",
    contentType: "application/pdf",
    contentDisposition: "inline",
  }

  afterEach(() => vi.unstubAllGlobals())

  it("sends the signed precondition only when requested", async () => {
    const put = vi.fn<typeof fetch>().mockResolvedValue(new Response())
    vi.stubGlobal("fetch", put)

    await performUpload(file, file.name, { ...config, ifNoneMatch: "*" })
    await performUpload(file, file.name, config)

    expect(put.mock.calls[0]?.[1]?.headers).toMatchObject({
      "Content-Type": config.contentType,
      "Content-Disposition": config.contentDisposition,
      "If-None-Match": "*",
    })
    expect(put.mock.calls[1]?.[1]?.headers).not.toHaveProperty("If-None-Match")
  })

  it("sends If-Match and reports a concurrent replacement", async () => {
    const put = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("<Error/>", { status: 412 }))
    vi.stubGlobal("fetch", put)

    await expect(
      performUpload(file, file.name, { ...config, ifMatch: '"etag-1"' }),
    ).rejects.toThrow("Another upload replaced this file")
    expect(put.mock.calls[0]?.[1]?.headers).toMatchObject({
      "If-Match": '"etag-1"',
    })
  })

  it.each([409, 412])(
    "reports a file ID conflict on S3 HTTP %i",
    async (status) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(new Response("<Error/>", { status })),
      )
      await expect(
        performUpload(file, file.name, { ...config, ifNoneMatch: "*" }),
      ).rejects.toThrow("A file with this ID already exists")
    },
  )
})

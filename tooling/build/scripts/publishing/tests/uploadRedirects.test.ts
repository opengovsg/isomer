import { afterEach, describe, expect, it, vi } from "vitest"

import {
  buildManifest,
  isSelfReferentialRedirect,
  normalizeSource,
  parseUploadCliArgs,
  partitionRedirects,
  resolveConcurrency,
  resolveUploadConfig,
} from "../uploadRedirects"

const baseArgs = [
  "node",
  "uploadRedirects.ts",
  "--redirects-json",
  "/tmp/redirects.json",
  "--s3-bucket-name",
  "my-bucket",
  "--site-name",
  "my-site",
  "--build-number",
  "42",
  "--concurrency",
  "100",
] as const

describe("parseUploadCliArgs", () => {
  it("parses publisher flags from argv", () => {
    // Arrange / Act / Assert
    expect(parseUploadCliArgs([...baseArgs])).toEqual({
      "redirects-json": "/tmp/redirects.json",
      "s3-bucket-name": "my-bucket",
      "site-name": "my-site",
      "build-number": "42",
      concurrency: "100",
    })
  })

  it("returns empty values when flags are absent", () => {
    // Arrange / Act / Assert
    expect(parseUploadCliArgs(["node", "uploadRedirects.ts"])).toEqual({})
  })
})

describe("resolveConcurrency", () => {
  it("uses S3_SYNC_CONCURRENCY when it is a positive integer", () => {
    // Arrange / Act / Assert
    expect(resolveConcurrency("47")).toBe(47)
  })

  it("falls back to 20 when unset or invalid", () => {
    // Arrange / Act / Assert
    expect(resolveConcurrency(undefined)).toBe(20)
    expect(resolveConcurrency("")).toBe(20)
    expect(resolveConcurrency("0")).toBe(20)
    expect(resolveConcurrency("-1")).toBe(20)
    expect(resolveConcurrency("nope")).toBe(20)
  })
})

describe("resolveUploadConfig", () => {
  it("reads all publisher inputs from argv", () => {
    // Arrange / Act / Assert
    expect(resolveUploadConfig([...baseArgs])).toEqual({
      redirectsJson: "/tmp/redirects.json",
      s3BucketName: "my-bucket",
      siteName: "my-site",
      buildNumber: "42",
      concurrency: 100,
    })
  })

  it("returns null when required inputs are missing", () => {
    // Arrange / Act / Assert
    expect(resolveUploadConfig(["node", "uploadRedirects.ts"])).toBeNull()
  })
})

// A redirect `source` is stored percent-encoded (the source schema forbids a
// raw space, so a space is persisted as "%20"). CloudFront percent-decodes the
// request path before it fetches from S3, so the object must be keyed by the
// DECODED path — otherwise the request 404s against a "%20" key that no
// incoming request ever reaches.
describe("normalizeSource", () => {
  it("percent-decodes a %20 source so the S3 key matches the decoded path CloudFront fetches", () => {
    // Arrange / Act
    const key = normalizeSource(
      "/files/conserved-buildings/trinity%20church11.4.05.pdf",
    )

    // Assert
    expect(key).toBe("files/conserved-buildings/trinity church11.4.05.pdf")
  })

  it("percent-decodes other encoded octets in the source", () => {
    // Arrange / Act / Assert
    expect(normalizeSource("/a%28b%29c")).toBe("a(b)c")
  })

  it("leaves an already-decoded source unchanged", () => {
    // Arrange / Act / Assert
    expect(normalizeSource("/-/media/corporate/list.pdf")).toBe(
      "-/media/corporate/list.pdf",
    )
  })

  it("trims and collapses slashes", () => {
    // Arrange / Act / Assert
    expect(normalizeSource("//foo//bar//")).toBe("foo/bar")
  })

  it("rejects a traversal segment smuggled in via percent-encoding", () => {
    // Arrange / Act / Assert — "%2e%2e" decodes to ".."
    expect(normalizeSource("/foo/%2e%2e/bar")).toBeNull()
  })

  it("rejects a control character smuggled in via percent-encoding", () => {
    // Arrange / Act / Assert — "%00" decodes to NUL
    expect(normalizeSource("/foo%00bar")).toBeNull()
  })

  it("rejects malformed percent-encoding", () => {
    // Arrange / Act / Assert — a lone "%" is not a valid escape sequence
    expect(normalizeSource("/foo%bar")).toBeNull()
  })
})

describe("isSelfReferentialRedirect", () => {
  it("detects an exact redirect whose resource reference resolved back to its source", () => {
    // Arrange / Act / Assert
    expect(
      isSelfReferentialRedirect({
        source: "/resources/students/class-exam-timetable",
        destination: "/resources/students/class-exam-timetable",
      }),
    ).toBe(true)
  })

  it("compares the request path after percent-decoding and removing query or fragment suffixes", () => {
    // Arrange / Act / Assert
    expect(
      isSelfReferentialRedirect({
        source: "/students/class%2Dexam%2Dtimetable",
        destination: "/students/class-exam-timetable?year=2026#schedule",
      }),
    ).toBe(true)
  })

  it("detects a wildcard that points back at its own prefix", () => {
    // Arrange / Act / Assert
    expect(
      isSelfReferentialRedirect({
        source: "/resources/students/*",
        destination: "/resources/students",
      }),
    ).toBe(true)
  })

  it("allows redirects to a different internal path or an external URL", () => {
    // Arrange / Act / Assert
    expect(
      isSelfReferentialRedirect({
        source: "/resources/students/*",
        destination: "/resources/alumni",
      }),
    ).toBe(false)
    expect(
      isSelfReferentialRedirect({
        source: "/resources/students",
        destination: "https://www.example.gov.sg/resources/students",
      }),
    ).toBe(false)
  })
})

describe("partitionRedirects", () => {
  it("splits exact from wildcard by source shape", () => {
    // Arrange / Act
    const { exact, manifestEntries } = partitionRedirects([
      { source: "/faq", destination: "/faqs" },
      { source: "/news/*", destination: "/newsroom" },
      { source: "/promotions/*", destination: "https://x.gov.sg/g" },
    ])

    // Assert
    expect(exact.map((r) => r.source)).toEqual(["/faq"])
    expect(manifestEntries.map((r) => r.source)).toEqual([
      "/news/*",
      "/promotions/*",
    ])
  })

  it("returns empty arrays when all rows are exact", () => {
    // Arrange / Act
    const { exact, manifestEntries } = partitionRedirects([
      { source: "/a", destination: "/b" },
    ])

    // Assert
    expect(exact).toHaveLength(1)
    expect(manifestEntries).toHaveLength(0)
  })

  it("returns empty arrays when input is empty", () => {
    // Arrange / Act
    const { exact, manifestEntries } = partitionRedirects([])

    // Assert
    expect(exact).toHaveLength(0)
    expect(manifestEntries).toHaveLength(0)
  })
})

describe("buildManifest", () => {
  it("produces a versioned flat map keyed by source", () => {
    // Arrange / Act / Assert
    expect(
      buildManifest([
        { source: "/news/*", destination: "/newsroom" },
        { source: "/promotions/*", destination: "https://x.gov.sg/g" },
      ]),
    ).toEqual({
      version: 1,
      redirects: {
        "/news/*": "/newsroom",
        "/promotions/*": "https://x.gov.sg/g",
      },
    })
  })

  it("returns an empty redirects map for an empty input", () => {
    // Arrange / Act / Assert
    expect(buildManifest([])).toEqual({ version: 1, redirects: {} })
  })

  describe("duplicate sources", () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it("keeps the first destination and warns instead of silently overwriting", () => {
      // Arrange
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)

      // Act
      const result = buildManifest([
        { source: "/news/*", destination: "/newsroom" },
        { source: "/news/*", destination: "/second-wins-if-not-guarded" },
      ])

      // Assert
      expect(result.redirects["/news/*"]).toBe("/newsroom")
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("/news/*"))
    })
  })
})

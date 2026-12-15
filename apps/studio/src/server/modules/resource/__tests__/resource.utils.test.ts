import { describe, expect, it } from "vitest"

import {
  escapeLikePattern,
  getSearchPaths,
  normalizeSearchQuery,
  tokenizeSearchQuery,
} from "../resource.utils"

describe("tokenizeSearchQuery", () => {
  it("returns empty array for empty string", () => {
    expect(tokenizeSearchQuery("")).toEqual([])
  })

  it("returns empty array for whitespace-only string", () => {
    expect(tokenizeSearchQuery("   ")).toEqual([])
  })

  it("handles multiple consecutive spaces between terms", () => {
    expect(tokenizeSearchQuery("foo   bar")).toEqual(["foo", "bar"])
  })

  it("lowercases all terms", () => {
    expect(tokenizeSearchQuery("Foo BAR")).toEqual(["foo", "bar"])
  })

  it("deduplicates repeated terms", () => {
    expect(tokenizeSearchQuery("foo foo bar")).toEqual(["foo", "bar"])
  })

  it("trims leading and trailing whitespace", () => {
    expect(tokenizeSearchQuery("  foo bar  ")).toEqual(["foo", "bar"])
  })

  it("reduces a pasted URL to its last path segment", () => {
    expect(
      tokenizeSearchQuery("https://www.agency.gov.sg/media/DC24-01/?ref=1#top"),
    ).toEqual(["dc24-01"])
  })

  it("reduces a site-relative path to its last segment", () => {
    expect(tokenizeSearchQuery("/circulars/dc24-01")).toEqual(["dc24-01"])
  })

  it("reduces a URL without a scheme to its last path segment", () => {
    expect(
      tokenizeSearchQuery("www.agency.gov.sg/circulars/DC24-01?token=x#top"),
    ).toEqual(["dc24-01"])
  })

  it("keeps words that merely contain a slash", () => {
    expect(tokenizeSearchQuery("24/7 hotline")).toEqual(["24/7", "hotline"])
  })

  it("drops an unfinished URL instead of throwing", () => {
    expect(tokenizeSearchQuery("https://")).toEqual([])
    expect(tokenizeSearchQuery("//")).toEqual([])
  })

  it("keeps valid terms alongside an unfinished URL", () => {
    expect(tokenizeSearchQuery("circular https://")).toEqual(["circular"])
  })

  it("returns empty array for a path without segments", () => {
    expect(tokenizeSearchQuery("/")).toEqual([])
  })
})

describe("normalizeSearchQuery", () => {
  it("keeps a pasted URL's path but drops its origin, query and fragment", () => {
    expect(
      normalizeSearchQuery(
        "https://www.agency.gov.sg/2024/Budget?token=x#top annual",
      ),
    ).toBe("/2024/budget annual")
  })

  it("treats a hostname followed by a path as a URL", () => {
    expect(
      normalizeSearchQuery("www.agency.gov.sg/circulars/dc24-01?token=x#top"),
    ).toBe("/circulars/dc24-01")
  })

  it("keeps plain words, including those containing a slash", () => {
    expect(normalizeSearchQuery("24/7 hotline")).toBe("24/7 hotline")
  })

  it("drops an unfinished URL", () => {
    expect(normalizeSearchQuery("circular https://")).toBe("circular")
  })
})

describe("getSearchPaths", () => {
  it("returns the paths of URL-like terms only", () => {
    expect(
      getSearchPaths(
        "annual https://www.agency.gov.sg/2024/budget/?ref=1 24/7",
      ),
    ).toEqual(["/2024/budget/"])
  })

  it("ignores a bare slash", () => {
    expect(getSearchPaths("/")).toEqual([])
  })
})

describe("escapeLikePattern", () => {
  it("escapes ILIKE wildcards and backslashes", () => {
    expect(escapeLikePattern("50%_off\\")).toBe("50\\%\\_off\\\\")
  })

  it("leaves other characters untouched", () => {
    expect(escapeLikePattern("dc24-01")).toBe("dc24-01")
  })
})

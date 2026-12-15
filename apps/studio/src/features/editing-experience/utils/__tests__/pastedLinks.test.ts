import { describe, expect, it } from "vitest"
import { MAX_PERMALINK_LENGTH } from "~/schemas/resource"

import { getOwnSitePath } from "../pastedLinks"

const studioOrigin = "https://studio.isomer.gov.sg"
const siteUrl = "https://www.agency.gov.sg"

describe("getOwnSitePath", () => {
  it.each([
    [
      "a Studio preview link",
      "https://studio.isomer.gov.sg/about-us",
      "/about-us",
    ],
    [
      "a live-site link",
      "https://www.agency.gov.sg/services/apply",
      "/services/apply",
    ],
    ["the live-site root", "https://www.agency.gov.sg/", "/"],
    ["a trailing slash", "https://www.agency.gov.sg/about-us/", "/about-us/"],
    [
      "the live site without www",
      "https://agency.gov.sg/about-us",
      "/about-us",
    ],
    [
      "the live site over http",
      "http://www.agency.gov.sg/about-us",
      "/about-us",
    ],
    ["an encoded path", "https://www.agency.gov.sg/caf%C3%A9", "/café"],
  ])("returns the path for %s", (_, href, expected) => {
    expect(getOwnSitePath(href, { studioOrigin, siteUrl })).toBe(expected)
  })

  it.each([
    ["another site", "https://www.other.gov.sg/about-us"],
    ["a subdomain of the live site", "https://beta.agency.gov.sg/about-us"],
    ["another scheme on the live host", "ftp://www.agency.gov.sg/about-us"],
    ["a reference link", "[resource:1:2]"],
    ["a relative path", "/about-us"],
    ["an email link", "mailto:test@example.com"],
    ["a malformed encoded path", "https://www.agency.gov.sg/%E0%A4%A"],
    ["a link with an anchor", "https://www.agency.gov.sg/faq#eligibility"],
    ["a link with a query", "https://www.agency.gov.sg/search?q=fees"],
    [
      "a Studio link with an anchor",
      "https://studio.isomer.gov.sg/faq#eligibility",
    ],
  ])("returns null for %s", (_, href) => {
    expect(getOwnSitePath(href, { studioOrigin, siteUrl })).toBeNull()
  })

  it("never matches the placeholder URL new sites start with", () => {
    expect(
      getOwnSitePath("https://www.isomer.gov.sg/about-us", {
        studioOrigin,
        siteUrl: "https://www.isomer.gov.sg",
      }),
    ).toBeNull()
  })

  it("never matches the placeholder URL without www", () => {
    expect(
      getOwnSitePath("https://isomer.gov.sg/about-us", {
        studioOrigin,
        siteUrl: "https://www.isomer.gov.sg",
      }),
    ).toBeNull()
  })

  it("matches the www form when the site URL has none", () => {
    expect(
      getOwnSitePath("https://www.agency.gov.sg/about-us", {
        studioOrigin,
        siteUrl: "https://agency.gov.sg",
      }),
    ).toBe("/about-us")
  })

  it("returns null for a path the lookup would reject as too long", () => {
    const path = `/${"a".repeat(MAX_PERMALINK_LENGTH)}`
    expect(
      getOwnSitePath(`https://www.agency.gov.sg${path}`, {
        studioOrigin,
        siteUrl,
      }),
    ).toBeNull()
    expect(
      getOwnSitePath(`https://www.agency.gov.sg${path.slice(0, -1)}`, {
        studioOrigin,
        siteUrl,
      }),
    ).toBe(path.slice(0, -1))
  })

  it("still matches Studio links when the site URL is unknown", () => {
    expect(
      getOwnSitePath("https://studio.isomer.gov.sg/about-us", {
        studioOrigin,
      }),
    ).toBe("/about-us")
  })
})

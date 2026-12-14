import { describe, expect, it } from "vitest"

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
    ["a trailing slash", "https://www.agency.gov.sg/about-us/", "/about-us"],
    [
      "a query and anchor",
      "https://www.agency.gov.sg/about-us?x=1#team",
      "/about-us",
    ],
    ["an encoded path", "https://www.agency.gov.sg/caf%C3%A9", "/café"],
  ])("returns the path for %s", (_, href, expected) => {
    expect(getOwnSitePath(href, { studioOrigin, siteUrl })).toBe(expected)
  })

  it.each([
    ["another site", "https://www.other.gov.sg/about-us"],
    [
      "the live site over a different scheme",
      "http://www.agency.gov.sg/about-us",
    ],
    ["a reference link", "[resource:1:2]"],
    ["a relative path", "/about-us"],
    ["an email link", "mailto:test@example.com"],
    ["a malformed encoded path", "https://www.agency.gov.sg/%E0%A4%A"],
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

  it("still matches Studio links when the site URL is unknown", () => {
    expect(
      getOwnSitePath("https://studio.isomer.gov.sg/about-us", {
        studioOrigin,
      }),
    ).toBe("/about-us")
  })
})

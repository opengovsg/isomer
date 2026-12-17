import { describe, expect, it } from "vitest"

import { isManagedSiteAsset } from "../isManagedSiteAsset"

const SITE_ID = 42
const UUID = "abcd1234-ab12-cd34-ef56-abcdef123456"

describe("isManagedSiteAsset", () => {
  it("accepts a managed site-storage asset for this site", () => {
    // Arrange / Act / Assert
    expect(
      isManagedSiteAsset(
        `/${SITE_ID}/${UUID}/grandma_knitting_icon.png`,
        SITE_ID,
      ),
    ).toBe(true)
  })

  it("accepts a real asset whose filename matches the placeholder", () => {
    // Arrange / Act / Assert
    expect(
      isManagedSiteAsset(
        `/${SITE_ID}/${UUID}/placeholder_no_image.png`,
        SITE_ID,
      ),
    ).toBe(true)
  })

  // A new block carries this src. It starts with "/" but has no storage key.
  it("rejects the built-in placeholder image", () => {
    // Arrange / Act / Assert
    expect(isManagedSiteAsset("/placeholder_no_image.png", SITE_ID)).toBe(false)
  })

  // deriveBakeKey throws unless the key folder starts with `${siteId}/`.
  it("rejects another site's asset", () => {
    // Arrange / Act / Assert
    expect(isManagedSiteAsset(`/99/${UUID}/photo.png`, SITE_ID)).toBe(false)
    expect(isManagedSiteAsset(`/420/${UUID}/photo.png`, SITE_ID)).toBe(false)
  })

  // No uuid folder, so parseAssetUrlToKey returns null and the save fails.
  it("rejects root-relative legacy paths", () => {
    // Arrange / Act / Assert
    expect(isManagedSiteAsset("/images/foo.jpg", SITE_ID)).toBe(false)
  })

  it("rejects protocol-relative URLs", () => {
    // Arrange / Act / Assert
    expect(isManagedSiteAsset("//evil.example.com/photo.jpg", SITE_ID)).toBe(
      false,
    )
  })

  it("rejects external/absolute URLs", () => {
    // Arrange / Act / Assert
    expect(isManagedSiteAsset("https://example.com/photo.jpg", SITE_ID)).toBe(
      false,
    )
  })

  it("rejects paths with extra nested segments", () => {
    // Arrange / Act / Assert
    expect(
      isManagedSiteAsset(`/${SITE_ID}/${UUID}/sub/photo.png`, SITE_ID),
    ).toBe(false)
  })

  it("rejects empty/undefined src", () => {
    // Arrange / Act / Assert
    expect(isManagedSiteAsset(undefined, SITE_ID)).toBe(false)
    expect(isManagedSiteAsset("", SITE_ID)).toBe(false)
  })
})

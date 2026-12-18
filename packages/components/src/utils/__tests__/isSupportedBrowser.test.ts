import { describe, expect, it } from "vitest"

import { isSupportedBrowser } from "../isSupportedBrowser"

describe("isSupportedBrowser", () => {
  it("should identify Chrome 110 as outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(false)
  })

  it("should identify Chrome 111 as not outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.0.0 Safari/537.36"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(true)
  })

  it("should identify Edge 110 as outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Edg/110.0.1587.41 Safari/537.36"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(false)
  })

  it("should identify Edge 111 as not outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Edg/111.0.1661.41 Safari/537.36"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(true)
  })

  it("should identify Firefox 110 as outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:110.0) Gecko/20100101 Firefox/110.0"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(false)
  })

  it("should identify Firefox 111 as not outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:111.0) Gecko/20100101 Firefox/111.0"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(true)
  })

  it("should identify Opera 51 as outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/64.0.3282.140 Safari/537.36 OPR/51.0.2830.40"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(false)
  })

  it("should identify an Opera UA on Chrome 111 as not outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.0.0 Safari/537.36 OPR/97.0.4719.43"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(true)
  })

  it("should identify Safari 16.3 as outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.3 Safari/605.1.15"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(false)
  })

  it("should identify Safari 16.4 as not outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.4 Safari/605.1.15"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(true)
  })

  it("should identify iOS 16.3 as outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 16_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.3 Mobile/15E148 Safari/604.1"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(false)
  })

  it("should identify iOS 16.4 as not outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 16_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.4 Mobile/15E148 Safari/604.1"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(true)
  })

  it("should identify IE 11 as outdated", () => {
    // Arrange / Act
    const userAgent =
      "Mozilla/5.0 (Windows NT 6.1; Trident/7.0; rv:11.0) like Gecko"

    // Assert
    expect(isSupportedBrowser({ userAgent })).toBe(false)
  })

  it("should return false for unknown browsers", () => {
    // Arrange / Act
    const unknownUserAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) UnknownBrowser/1.0"

    // Assert
    expect(isSupportedBrowser({ userAgent: unknownUserAgent })).toBe(false)
  })

  // fail-safe cases
  it("should return true if no userAgent is provided", () => {
    // Arrange / Act / Assert
    expect(isSupportedBrowser({})).toBe(true)
  })

  // fail-safe cases
  it("should return true if empty string userAgent is provided", () => {
    // Arrange / Act / Assert
    expect(isSupportedBrowser({ userAgent: "" })).toBe(true)
  })

  // fail-safe cases
  it("should return true if userAgent is undefined", () => {
    // Arrange / Act / Assert
    expect(isSupportedBrowser({ userAgent: undefined })).toBe(true)
  })

  // fail-safe cases
  it("should return true if userAgent is null", () => {
    // Arrange / Act / Assert
    expect(isSupportedBrowser({ userAgent: null })).toBe(true)
  })
})

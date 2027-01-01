import { describe, expect, it } from "vitest"
import { isExternalUrl } from "~/utils/isExternalUrl"

describe("isExternalUrl", () => {
  it("should return true for external URLs", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl("https://example.com")).toBe(true)
    expect(isExternalUrl("http://example.com")).toBe(true)
  })

  it("should return false for internal URLs starting with '/'", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl("/internal-page")).toBe(false)
  })

  it("should return false for URLs starting with '#'", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl("#section")).toBe(false)
  })

  it("should return false for URLs starting with '[resource:'", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl("[resource:some-resource]")).toBe(false)
  })

  it("should return false for undefined or empty string", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl(undefined)).toBe(false)
    expect(isExternalUrl("")).toBe(false)
  })

  it("should return false for mailto: links", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl("mailto:test@example.com")).toBe(false)
  })

  it("should return false for tel: links", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl("tel:+6512345678")).toBe(false)
  })

  it("should return false for mailto:/tel: links regardless of scheme casing", () => {
    // Arrange / Act / Assert
    expect(isExternalUrl("MAILTO:test@example.com")).toBe(false)
    expect(isExternalUrl("Mailto:test@example.com")).toBe(false)
    expect(isExternalUrl("TEL:+6512345678")).toBe(false)
    expect(isExternalUrl("Tel:+6512345678")).toBe(false)
  })
})

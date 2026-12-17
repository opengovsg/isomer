import { describe, expect, it } from "vitest"
import { LINK_TYPES } from "~/features/editing-experience/components/LinkEditor/constants"

import { getAvailableLinkTypes, linkEditorSchema } from "./LinkEditorModal"

describe("linkEditorSchema", () => {
  it("accepts a valid external link", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "https://isomer.gov.sg",
    })

    // Assert
    expect(result.success).toBe(true)
  })

  it("rejects an empty linkText", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "",
      linkHref: "https://isomer.gov.sg",
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("rejects an empty linkHref", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "",
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("trims stray leading/trailing whitespace from a valid linkHref", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "  https://isomer.gov.sg  ",
    })

    // Assert
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.linkHref).toBe("https://isomer.gov.sg")
    }
  })

  it("rejects a linkHref that is only whitespace", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "   ",
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("does not reject a valid link containing internal whitespace-like characters", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "https://example.com/foo\tbar\nbaz",
    })

    // Assert
    expect(result.success).toBe(true)
  })

  it("rejects a bare https:// scheme with no domain", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "https://",
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("rejects a bare mailto: scheme with no address", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "mailto:",
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("rejects an external link with a malformed host", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "https://exa mple.com",
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("accepts a well-formed mailto: link", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "mailto:foo@example.com",
    })

    // Assert
    expect(result.success).toBe(true)
  })

  it("accepts a Page-type reference link, unaffected by the URL check", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "[resource:1:2]",
    })

    // Assert
    expect(result.success).toBe(true)
  })

  it("accepts a File-type link, unaffected by the URL check", () => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref: "/123/550e8400-e29b-41d4-a716-446655440000/file.pdf",
    })

    // Assert
    expect(result.success).toBe(true)
  })

  // Known limitation, accepted as a tradeoff: these are benign patterns
  // (protocol-relative / bare-domain), but our External input always
  // auto-prepends "https://" (LinkHrefEditor.tsx), so neither reaches this
  // schema through the actual UI today.
  it.each(["//example.com", "example.com"])(
    "rejects an unprefixed external-looking href: %s (known limitation)",
    (linkHref) => {
      // Arrange / Act
      const result = linkEditorSchema.safeParse({
        linkText: "Isomer",
        linkHref,
      })

      // Assert
      expect(result.success).toBe(false)
    },
  )

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "  javascript:alert(1)",
    // Browsers strip internal tabs/newlines/CRs before parsing the URL
    // scheme, so these are all equivalent to "javascript:alert(1)".
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    "java\rscript:alert(1)",
    "\tjavascript:alert(1)",
  ])("rejects a disallowed href scheme: %s", (linkHref) => {
    // Arrange / Act
    const result = linkEditorSchema.safeParse({
      linkText: "Isomer",
      linkHref,
    })

    // Assert
    expect(result.success).toBe(false)
  })
})

describe("getAvailableLinkTypes", () => {
  const linkTypes = {
    [LINK_TYPES.Page]: { label: "Page" },
    [LINK_TYPES.File]: { label: "File" },
    [LINK_TYPES.External]: { label: "External" },
  }

  it("offers every link type when there is a site and an upload target", () => {
    // Arrange / Act
    const result = getAvailableLinkTypes(linkTypes, {
      hasSite: true,
      canUpload: true,
    })

    // Assert
    expect(Object.keys(result)).toEqual(Object.keys(linkTypes))
  })

  it("hides file links when nothing names an upload target", () => {
    // Arrange / Act
    const result = getAvailableLinkTypes(linkTypes, {
      hasSite: true,
      canUpload: false,
    })

    // Assert
    expect(Object.keys(result)).toEqual([LINK_TYPES.Page, LINK_TYPES.External])
  })

  it("hides page and file links outside a site", () => {
    // Arrange / Act
    const result = getAvailableLinkTypes(linkTypes, {
      hasSite: false,
      canUpload: false,
    })

    // Assert
    expect(Object.keys(result)).toEqual([LINK_TYPES.External])
  })
})

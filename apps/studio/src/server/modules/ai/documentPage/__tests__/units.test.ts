import type { DocumentUnit } from "~/schemas/ai"

import { cleanText, toValidAltText } from "../cleanText"
import { cleanUnits } from "../units"

const clean = (node: unknown) => cleanUnits([{ type: "content", node }])

describe("cleanText", () => {
  it.each([
    ["m² and café", "m² and café"],
    ["① １２ Ⓐ", "1 12 A"],
    ["⓫ ⓴ ⓵ ⓿ 🅐 🅰", "11 20 1 0 A A"],
    ["a\u0000b\uD800c", "abc"],
    ["👍🏽 ok", "👍🏽 ok"],
  ])("cleans %j", (input, expected) => {
    expect(cleanText(input)).toBe(expected)
  })
})

describe("toValidAltText", () => {
  it("rejects text that Isomer doesn't accept", () => {
    expect(toValidAltText("")).toBeUndefined()
    expect(toValidAltText("  A\n park ")).toBe("A park")
  })
})

describe("cleanUnits", () => {
  it("keeps safe links and drops the rest", () => {
    const hrefs = [
      "https://a.gov.sg",
      "mailto:a@b.sg",
      "tel:123",
      "javascript:alert(1)",
      "#top",
    ]
    const { units } = clean({
      type: "paragraph",
      content: hrefs.map((href) => ({
        type: "text",
        text: href,
        marks: [{ type: "link", attrs: { href } }],
      })),
    })

    const json = JSON.stringify(units)
    expect(json.match(/"type":"link"/g)).toHaveLength(3)
    expect(json, "keeps the text of an unsafe link").toContain(
      "javascript:alert(1)",
    )
  })

  it("drops unknown nodes and attributes", () => {
    const { units } = clean({
      type: "script",
      onclick: "x",
      content: [{ type: "text", text: "Hi", marks: [{ type: "evil" }] }],
    })

    expect(units).toEqual([
      {
        id: "u1",
        type: "text",
        node: { type: "paragraph", content: [{ type: "text", text: "Hi" }] },
        position: undefined,
      },
    ])
  })

  it("rejects a document that is too long, even without spaces", () => {
    const units: DocumentUnit[] = Array.from({ length: 11 }, () => ({
      type: "content",
      node: { type: "text", text: "字".repeat(10_000) },
    }))

    expect(() => cleanUnits(units)).toThrow("This document is too long")
  })
})

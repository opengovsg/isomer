import Ajv2019 from "ajv/dist/2019"
import { describe, expect, it } from "vitest"
import { schema } from "~/schemas"

// Studio's options: a stricter or looser validator would test another schema.
const validate = new Ajv2019({
  useDefaults: true,
  allErrors: true,
  strict: false,
  logger: false,
  discriminator: true,
  unicodeRegExp: false,
}).compile(schema)

const text = (value: string, marks?: unknown[]) => ({
  type: "text",
  text: value,
  ...(marks && { marks }),
})
const paragraph = (value = "Hello", marks?: unknown[]) => ({
  type: "paragraph",
  content: [text(value, marks)],
})
const heading = (level: number, marks?: unknown[]) => ({
  type: "heading",
  attrs: { level },
  content: [text("Title", marks)],
})
const table = {
  type: "table",
  attrs: { caption: "Fees" },
  content: [
    {
      type: "tableRow",
      content: [{ type: "tableHeader", content: [paragraph("Item")] }],
    },
  ],
}
const link = (href: string) => [{ type: "link", attrs: { href } }]

const pageWith = (block: unknown) => ({
  version: "0.1.0",
  layout: "content",
  page: { contentPageHeader: { summary: "", showThumbnail: false } },
  content: [block],
})
const prose = (...content: unknown[]) => pageWith({ type: "prose", content })
const callout = (...content: unknown[]) =>
  pageWith({ type: "callout", content: { type: "prose", content } })
const accordion = (...content: unknown[]) =>
  pageWith({
    type: "accordion",
    summary: "Who can apply",
    details: { type: "prose", content },
  })
const contentpic = (...content: unknown[]) =>
  pageWith({
    type: "contentpic",
    imageSrc: "/1/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b/photo.png",
    imageAlt: "The minister at the launch",
    content: { type: "prose", content },
  })

describe("rich text the editor can make", () => {
  it("allows heading levels 2 to 5 only", () => {
    expect(validate(prose(heading(5)))).toBe(true)
    expect(validate(prose(heading(6)))).toBe(false)
  })

  it("keeps headings free of formatting", () => {
    expect(validate(prose(heading(2, [{ type: "bold" }])))).toBe(false)
  })

  it("refuses the code mark", () => {
    expect(validate(prose(paragraph("x", [{ type: "bold" }])))).toBe(true)
    expect(validate(prose(paragraph("x", [{ type: "code" }])))).toBe(false)
  })

  it("offers each block's editor only its own nodes", () => {
    expect(validate(prose(heading(2), table))).toBe(true)
    expect(validate(callout(paragraph()))).toBe(true)
    expect(validate(callout(heading(2)))).toBe(false)
    expect(validate(callout(table))).toBe(false)
    expect(validate(accordion(table))).toBe(true)
    expect(validate(accordion(heading(2)))).toBe(false)
    expect(validate(contentpic(heading(2)))).toBe(true)
    expect(validate(contentpic(table))).toBe(false)
  })

  it("starts each list item with a paragraph", () => {
    const list = (...items: unknown[][]) => ({
      type: "unorderedList",
      content: items.map((content) => ({ type: "listItem", content })),
    })
    const nested = list([paragraph()])

    expect(validate(prose(list([paragraph(), nested])))).toBe(true)
    expect(validate(prose(list([nested])))).toBe(false)
    expect(validate(prose(list([paragraph(), paragraph()])))).toBe(false)
  })

  it("accepts only the link kinds Studio supports", () => {
    for (const href of [
      "https://www.gov.sg",
      "mailto:help@gov.sg",
      "tel:+6561234567",
      "sms:+6561234567",
      "[resource:1:2]",
      "/about",
    ]) {
      expect(validate(prose(paragraph("x", link(href)))), href).toBe(true)
    }
    for (const href of ["http://www.gov.sg", "//www.gov.sg", "javascript:x"]) {
      expect(validate(prose(paragraph("x", link(href)))), href).toBe(false)
    }
  })
})

describe("dates", () => {
  const article = (date: string) => ({
    version: "0.1.0",
    layout: "article",
    page: { category: "", articlePageHeader: { summary: "" }, date },
    content: [],
  })

  it("accepts the formats the renderer can read, or a cleared date", () => {
    for (const date of ["01/02/2024", "1 Feb 2024", "2024-02-01", ""]) {
      expect(validate(article(date)), date).toBe(true)
    }
  })

  it("refuses anything else", () => {
    for (const date of ["01/0", "next week", "2024/02/01"]) {
      expect(validate(article(date)), date).toBe(false)
    }
  })

  it("refuses days, months and month names that do not exist", () => {
    for (const date of ["32/01/2023", "01/13/2023", "1 Banana 2024"]) {
      expect(validate(article(date)), date).toBe(false)
    }
    expect(validate(article("1 January 2024"))).toBe(true)
  })
})

describe("date filter dates", () => {
  // The renderer reads these with parseISO: any other shape crashes it.
  const tagged = (date: string, endDate?: string) => ({
    version: "0.1.0",
    layout: "article",
    page: {
      category: "",
      articlePageHeader: { summary: "" },
      dateTagged: [
        {
          id: "0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b",
          date,
          ...(endDate !== undefined && { endDate }),
        },
      ],
    },
    content: [],
  })

  it("accepts the dates Studio's picker saves", () => {
    expect(validate(tagged("2024-02-01"))).toBe(true)
    expect(validate(tagged("2024-02-01", "2024-02-03"))).toBe(true)
  })

  it("refuses other shapes and empty dates, for both bounds", () => {
    for (const date of ["01/02/2024", "", "2024-13-01"]) {
      expect(validate(tagged(date)), `date ${date}`).toBe(false)
      expect(validate(tagged("2024-02-01", date)), `endDate ${date}`).toBe(
        false,
      )
    }
  })
})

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

const prose = {
  type: "prose",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }],
}
const hero = {
  type: "hero",
  variant: "gradient",
  title: "Welcome",
  backgroundUrl: "/hero.png",
}
const infobar = { type: "infobar", title: "Read more" }
const childrenPages = {
  type: "childrenpages",
  variant: "rows",
  showSummary: true,
  showThumbnail: false,
}

const contentPage = (content: unknown[]) => ({
  version: "0.1.0",
  layout: "content",
  page: { contentPageHeader: { summary: "", showThumbnail: false } },
  content,
})
const homepage = (content: unknown[]) => ({
  version: "0.1.0",
  layout: "homepage",
  page: {},
  content,
})
const indexPage = (content: unknown[]) => ({
  ...contentPage(content),
  layout: "index",
})

describe("page layouts", () => {
  it("accepts file URLs through link layouts and rejects the removed file layout", () => {
    const page = {
      version: "0.1.0",
      layout: "link",
      page: { category: "Publications", ref: "https://example.com/report.pdf" },
      content: [],
    }

    expect(validate(page)).toBe(true)
    expect(validate({ ...page, layout: "file" })).toBe(false)
  })

  it("checks a page against its own layout and fills that layout's defaults", () => {
    const page = {
      ...contentPage([prose]),
      page: { contentPageHeader: { summary: "" } },
    }

    expect(validate(page)).toBe(true)
    expect(page.page.contentPageHeader).toEqual({
      summary: "",
      showThumbnail: false,
    })
    // Valid for an index page, which takes the same page fields, but not for
    // an article, which needs its own.
    expect(validate({ ...contentPage([prose]), layout: "article" })).toBe(false)
  })

  it("refuses blocks Studio does not offer on the layout", () => {
    expect(validate(contentPage([prose, infobar]))).toBe(true)
    expect(validate(contentPage([childrenPages]))).toBe(false)
    expect(validate(contentPage([hero]))).toBe(false)
  })

  it("accepts blocks only admins add, on any layout with content", () => {
    const iframe = {
      type: "iframe",
      title: "Map",
      content:
        '<iframe src="https://www.google.com/maps/embed?pb=1" title="Map"></iframe>',
    }

    expect(validate(contentPage([iframe]))).toBe(true)
    expect(validate(homepage([iframe]))).toBe(true)
  })

  it("keeps the hero as the homepage's first block", () => {
    expect(validate(homepage([hero, infobar]))).toBe(true)
    expect(validate(homepage([infobar]))).toBe(true)
    expect(validate(homepage([infobar, hero]))).toBe(false)
  })

  it("allows at most one child pages block", () => {
    expect(validate(indexPage([childrenPages, prose]))).toBe(true)
    expect(validate(indexPage([childrenPages, childrenPages]))).toBe(false)
  })
})

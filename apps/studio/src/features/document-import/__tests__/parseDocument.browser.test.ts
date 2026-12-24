import { MAX_DOCUMENT_BYTES } from "~/schemas/ai"

import type { ParsedDocument, ProseNode } from "../types"
import { parseDocument } from "../parseDocument"

const docxUrl = new URL("./fixtures/garden-grant.docx", import.meta.url).href
const pdfUrl = new URL("./fixtures/garden-grant.pdf", import.meta.url).href
const runtimeAssetsUrl = new URL(
  "./fixtures/chinese-and-jpeg2000.pdf",
  import.meta.url,
).href
const noTextUrl = new URL("./fixtures/no-text.pdf", import.meta.url).href
const passwordUrl = new URL("./fixtures/password.pdf", import.meta.url).href
const longPdfUrl = new URL("./fixtures/21-pages.pdf", import.meta.url).href

const load = async (url: string, name: string) =>
  new File([await (await fetch(url)).blob()], name)

const BASE64_JPEG_START = "/9j/"

const JOINERS: Record<string, string> = {
  tableRow: " | ",
  listItem: " / ",
  table: " / ",
  orderedList: " / ",
  unorderedList: " / ",
}

const inline = ({
  type,
  text = "",
  marks = [],
  content = [],
}: ProseNode): string =>
  type === "text"
    ? marks.reduce(
        (result, mark) =>
          mark.type === "link"
            ? `[${result}](${String(mark.attrs?.href)})`
            : `<${mark.type}>${result}</>`,
        text,
      )
    : content.map(inline).join(JOINERS[type] ?? "")

const outline = ({ units }: ParsedDocument) =>
  units.map((unit) => {
    if (unit.type === "image") return `image: ${unit.alt}`
    const node = unit.node as ProseNode
    const level = node.attrs?.level
    return `${node.type}${typeof level === "number" ? level : ""}: ${inline(node)}`
  })

describe("parseDocument", () => {
  it("reads a Word document", async () => {
    const result = await parseDocument(await load(docxUrl, "a.docx"))

    expect(outline(result)).toMatchInlineSnapshot(`
      [
        "heading2: Community Garden Grant",
        "paragraph: The Community Garden Grant helps residents start gardens in their neighbourhood. It pays for soil, tools and training.",
        "heading2: How to apply",
        "orderedList: <bold>Form a group:</> gather at least five residents. / <bold>Choose a site:</> check it with your town council. / <bold>Submit the form:</> apply before 31 March 2027.",
        "heading2: What the grant covers",
        "unorderedList: Soil and compost / Tools / Training",
        "table: <bold>Group size</> | <bold>Grant</> / 5 to 10 | $1,000 / 11 to 20 | $2,500",
        "image: Residents planting herbs",
        "heading2: Frequently asked questions",
        "heading3: Who can apply?",
        "paragraph: Any resident aged 18 or older. See [the gardening guide](https://www.nparks.gov.sg/gardening)",
        "heading3: When will we hear back?",
        "paragraph: Within six weeks.",
      ]
    `)
    expect(result.images.get("img1")?.type).toBe("image/jpeg")
    expect(result.units.find(({ type }) => type === "image")).toMatchObject({
      preview: expect.stringMatching(new RegExp(`^${BASE64_JPEG_START}`)),
    })
    expect(result.notices).toEqual([])
  })

  it("reads PDF text and images that need pdf.js character maps and decoders", async () => {
    const result = await parseDocument(await load(runtimeAssetsUrl, "a.pdf"))

    expect(outline(result)).toEqual([
      "paragraph: Community garden grant details here.",
      "paragraph: 社区花园",
      "image: undefined",
    ])
  })

  it("reads a PDF", async () => {
    const result = await parseDocument(await load(pdfUrl, "a.PDF"))

    expect(outline(result)).toMatchInlineSnapshot(`
      [
        "heading2: Community Garden Grant",
        "paragraph: The Community Garden Grant helps residents start gardens in their neighbourhood. It pays for soil, tools and training for groups of at least five people.",
        "heading3: How to apply",
        "orderedList: <bold>Form a group:</> gather at least five residents who live near the site. / <bold>Choose a site:</> pick a spot and check it with your town council. / <bold>Submit the form:</> apply online before 31 March 2027.",
        "heading3: What the grant covers",
        "unorderedList: Soil and compost / Tools / Spades / Watering cans / Training",
        "table: Group size | Grant | Notes / 5 to 10 | $1,000 | Paid once / 11 to 20 | $2,500 | Paid in two parts over the first year of the garden, after a visit",
        "image: undefined",
        "heading3: Frequently asked questions",
        "heading4: Who can apply?",
        "paragraph: Any resident aged 18 or older. See [the gardening guide](https://www.nparks.gov.sg/gardening) for ideas and tips.",
        "heading4: When will we hear back?",
        "paragraph: Within six weeks. 我们会通过电邮通知您。",
        "paragraph: For help, call us or write in. You can also visit any community club to talk to our staff about your plans.",
      ]
    `)
    expect(result.pageCount).toBe(2)
    expect(result.images.size).toBe(1)
    expect(result.notices).toEqual([
      { type: "leftOut", text: "Ministry of Gardens" },
    ])
  })

  it.each([
    [
      "an old Word file",
      () => new File(["x"], "a.doc"),
      "Upload a .docx or PDF",
    ],
    [
      "a file that's too large",
      () => new File([new Uint8Array(MAX_DOCUMENT_BYTES + 1)], "a.pdf"),
      "This document is too long",
    ],
    ["a PDF with too many pages", () => load(longPdfUrl, "a.pdf"), "too long"],
    ["a scan", () => load(noTextUrl, "a.pdf"), "any selectable text"],
    ["a password", () => load(passwordUrl, "a.pdf"), "couldn't open this file"],
    ["a broken PDF", () => new File(["x"], "a.pdf"), "couldn't open this file"],
    [
      "a broken .docx",
      () => new File(["x"], "a.docx"),
      "couldn't open this file",
    ],
  ])("explains the problem with %s", async (_, getFile, message) => {
    const file = await getFile()

    await expect(parseDocument(file)).rejects.toThrow(message)
  })
})

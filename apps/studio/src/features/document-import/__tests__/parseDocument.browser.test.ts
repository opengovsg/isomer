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

interface PdfPageSpec {
  text?: string
  sidewaysText?: string
  drawing?: string
  images?: {
    color: string
    x: number
    y: number
    width: number
    height: number
  }[]
}

const IMAGE_EDGE = 200

const toJpegHex = (color: string) => {
  const canvas = document.createElement("canvas")
  canvas.width = IMAGE_EDGE
  canvas.height = IMAGE_EDGE
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Canvas isn't available")
  context.fillStyle = color
  context.fillRect(0, 0, IMAGE_EDGE, IMAGE_EDGE)
  const jpeg = atob(canvas.toDataURL("image/jpeg").split(",")[1] ?? "")
  return [...jpeg]
    .map((byte) => byte.charCodeAt(0).toString(16).padStart(2, "0"))
    .join("")
}

/** A US Letter PDF. Hex keeps the images as text, so lengths are simple. */
const makePdf = (pages: PdfPageSpec[]) => {
  const objects: string[] = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "",
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ]
  const add = (body: string) => objects.push(body)
  const stream = (dictionary: string, data: string) =>
    `<<${dictionary}/Length ${data.length}>>\nstream\n${data}\nendstream`
  const pageIds: number[] = []
  for (const { text, sidewaysText, drawing: extra, images = [] } of pages) {
    const names: string[] = []
    const drawing: string[] = []
    for (const { color, x, y, width, height } of images) {
      const id = add(
        stream(
          `/Type/XObject/Subtype/Image/Width ${IMAGE_EDGE}/Height ${IMAGE_EDGE}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter[/ASCIIHexDecode/DCTDecode]`,
          `${toJpegHex(color)}>`,
        ),
      )
      names.push(`/I${id} ${id} 0 R`)
      drawing.push(`q ${width} 0 0 ${height} ${x} ${y} cm /I${id} Do Q`)
    }
    if (extra) drawing.push(extra)
    if (text) drawing.push(`BT /F1 12 Tf 72 600 Td (${text}) Tj ET`)
    if (sidewaysText) {
      drawing.push(`BT /F1 12 Tf 0 1 -1 0 40 300 Tm (${sidewaysText}) Tj ET`)
    }
    const contentId = add(stream("", drawing.join("\n")))
    pageIds.push(
      add(
        `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents ${contentId} 0 R/Resources<</Font<</F1 3 0 R>>/XObject<<${names.join(" ")}>>>>>>`,
      ),
    )
  }
  objects[1] = `<</Type/Pages/Count ${pageIds.length}/Kids[${pageIds.map((id) => `${id} 0 R`).join(" ")}]>>`

  let body = "%PDF-1.4\n"
  const offsets = objects.map((object, index) => {
    const offset = body.length
    body += `${index + 1} 0 obj\n${object}\nendobj\n`
    return `${String(offset).padStart(10, "0")} 00000 n \n`
  })
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join("")}`
  const trailer = `trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${body.length}\n%%EOF`
  return new File([body, xref, trailer], "made.pdf")
}

describe("parseDocument", () => {
  it("keeps text above a table out of it when the page has a clipping box", async () => {
    // The table reaches the box's edges and continues on the next page, so its
    // last row has no line below it
    const clip = "72 72 468 648 re W n"
    const across = [172, 122].map((y) => `90 ${y} m 540 ${y} l S`)
    const down = [90, 183, 540].map((x) => `${x} 172 m ${x} 72 l S`)
    const texts = [
      [100, 145, "Scope"],
      [200, 145, "Meaning"],
      [100, 95, "Area"],
      [200, 95, "A product"],
    ].map(([x, y, text]) => `BT /F1 12 Tf ${x} ${y} Td (${text}) Tj ET`)

    const result = await parseDocument(
      makePdf([
        {
          text: "Text above the table",
          drawing: [clip, ...across, ...down, ...texts].join("\n"),
        },
      ]),
    )

    expect(outline(result)).toEqual([
      "paragraph: Text above the table",
      "table: Scope | Meaning / Area | A product",
    ])
  })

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

  it("keeps different photos of the same size and drops a repeated logo", async () => {
    // Arrange
    const box = { x: 72, y: 400, width: 100, height: 100 }
    const logo = { color: "blue", x: 72, y: 700, width: 60, height: 60 }
    const file = makePdf([
      { text: "First page", images: [{ ...box, color: "red" }, logo] },
      { text: "Second page", images: [{ ...box, color: "green" }, logo] },
    ])

    // Act
    const { images, notices } = await parseDocument(file)

    // Assert
    expect(images.size).toBe(2)
    expect(notices).toEqual([{ type: "visualsNotAdded", count: 1 }])
  })

  it("reports a scanned page and sideways text", async () => {
    // Arrange
    const file = makePdf([
      { text: "First page", sidewaysText: "Draft copy" },
      { images: [{ color: "red", x: 0, y: 0, width: 612, height: 792 }] },
    ])

    // Act
    const { images, notices } = await parseDocument(file)

    // Assert
    expect(images.size).toBe(0)
    expect(notices).toEqual([
      { type: "leftOut", text: "Draft copy" },
      { type: "scannedPages", pages: [2] },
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

import type { IsomerComponent } from "@opengovsg/isomer-components"
import type { DocumentPageLayout, DocumentUnit } from "~/schemas/ai"
import { schema } from "@opengovsg/isomer-components"
import { TableRow } from "@tiptap/extension-table"
import { getSchema } from "@tiptap/react"
import { format } from "date-fns"
import {
  BASE_EXTENSIONS,
  IsomerHeading,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
  PROSE_EXTENSIONS,
  TEXT_EDITOR_EXTRA_EXTENSIONS,
} from "~/features/editing-experience/hooks/useTextEditor/constants"
import { normalizeProseContentForEditor } from "~/features/editing-experience/utils/normalizeProseContentForEditor"
import { ajv } from "~/utils/ajv"

import type { Plan, PlanBlock } from "../plan"
import { assemblePage } from "../assemblePage"
import { ALLOWED_BLOCK_TYPES } from "../plan"
import { getSystemPrompt } from "../prompt"
import { cleanUnits, getNodeText } from "../units"

const validatePage = ajv.compile(schema)

const EDITOR_SCHEMAS = {
  prose: getSchema([...BASE_EXTENSIONS, ...TEXT_EDITOR_EXTRA_EXTENSIONS]),
  accordion: getSchema([
    ...BASE_EXTENSIONS,
    ...PROSE_EXTENSIONS,
    TableRow,
    IsomerTable,
    IsomerTableCell,
    IsomerTableHeader,
  ]),
  callout: getSchema([...BASE_EXTENSIONS, ...PROSE_EXTENSIONS]),
  contentpic: getSchema([
    ...BASE_EXTENSIONS,
    ...PROSE_EXTENSIONS,
    IsomerHeading,
  ]),
}
const expectEditable = (component: IsomerComponent) => {
  const [editor, content] =
    component.type === "prose"
      ? [EDITOR_SCHEMAS.prose, component]
      : component.type === "accordion"
        ? [EDITOR_SCHEMAS.accordion, component.details]
        : component.type === "callout"
          ? [EDITOR_SCHEMAS.callout, component.content]
          : component.type === "contentpic"
            ? [EDITOR_SCHEMAS.contentpic, component.content]
            : []
  if (editor)
    editor.nodeFromJSON(normalizeProseContentForEditor(content)).check()
}

const text = (value: string, marks?: object[]) => ({
  type: "text",
  text: value,
  ...(marks && { marks }),
})
const link = (href: string) => [{ type: "link", attrs: { href } }]
const bold = [{ type: "bold" }]
const node = (value: unknown): DocumentUnit => ({
  type: "content",
  node: value,
})
const paragraph = (...content: (string | object)[]) =>
  node({
    type: "paragraph",
    content: content.map((part) =>
      typeof part === "string" ? text(part) : part,
    ),
  })
const heading = (value: string, level = 2) =>
  node({ type: "heading", attrs: { level }, content: [text(value)] })
const listItem = (...content: object[]) => ({
  type: "listItem",
  content: [{ type: "paragraph", content }],
})
const list = (...items: object[]) =>
  node({ type: "orderedList", content: items })
const image = (alt?: string): DocumentUnit => ({
  type: "image",
  imageId: "img1",
  alt,
})

const build = (
  documentUnits: DocumentUnit[],
  plan: Partial<Plan> | null,
  layout: DocumentPageLayout = "content",
) => {
  const { units } = cleanUnits(documentUnits)
  const result = assemblePage({
    layout,
    units,
    plan: plan && {
      summary: { generated: "A summary" },
      blocks: [],
      altTexts: [],
      omitted: [],
      ...plan,
    },
  })
  expect(validatePage(result.page)).toBe(true)
  return {
    ...result,
    blocks: result.page.content as IsomerComponent[],
  }
}
const block = (value: PlanBlock): Partial<Plan> => ({ blocks: [value] })

describe("assemblePage", () => {
  describe("each block type", () => {
    const cases: [
      string,
      DocumentUnit[],
      PlanBlock,
      object,
      DocumentPageLayout?,
    ][] = [
      [
        "steps, from list items that open with a bold phrase",
        [
          heading("How to apply"),
          list(
            listItem(text("Step 1: Register", bold), text(" with Singpass")),
            listItem(text("Submit the form")),
          ),
        ],
        {
          type: "steps",
          titleId: "u1",
          items: [{ titleId: "u2.1" }, { titleId: "u2.2" }],
        },
        {
          type: "steps",
          title: "How to apply",
          steps: [
            { title: "Register", description: "With Singpass" },
            { title: "Submit the form" },
          ],
        },
      ],
      [
        "keystatistics",
        [heading("Results"), paragraph("3.3%"), paragraph("GDP growth")],
        {
          type: "keystatistics",
          titleId: "u1",
          items: [{ titleId: "u2", descriptionId: "u3" }],
        },
        {
          type: "keystatistics",
          title: "Results",
          statistics: [{ value: "3.3%", label: "GDP growth" }],
        },
      ],
      [
        "infocols, with a title the document lacks",
        [paragraph("Fast"), paragraph("Free")],
        {
          type: "infocols",
          generatedTitle: "Benefits",
          items: [{ titleId: "u1" }, { titleId: "u2" }],
        },
        {
          type: "infocols",
          title: "Benefits",
          infoBoxes: [{ title: "Fast" }, { title: "Free" }],
        },
      ],
      [
        "infocards, with links",
        [
          heading("Schemes"),
          paragraph(text("Grant A", link("https://a.gov.sg"))),
        ],
        {
          type: "infocards",
          titleId: "u1",
          items: [{ titleId: "u2", linkId: "l1" }],
        },
        {
          type: "infocards",
          variant: "cardsWithoutImages",
          cards: [{ title: "Grant A", url: "https://a.gov.sg" }],
        },
      ],
      [
        "infocards, with images",
        [heading("People"), paragraph("Officer"), image("An officer")],
        {
          type: "infocards",
          titleId: "u1",
          items: [{ titleId: "u2", imageId: "u3" }],
        },
        {
          type: "infocards",
          variant: "cardsWithImages",
          cards: [{ title: "Officer", imageAlt: "An officer" }],
        },
      ],
      [
        "contentpic",
        [image("A minister"), paragraph("Biography")],
        { type: "contentpic", imageId: "u1", unitIds: ["u2"] },
        { type: "contentpic", imageAlt: "A minister" },
      ],
      [
        "infobar",
        [
          heading("Ready?"),
          paragraph(text("Apply now", link("https://a.gov.sg"))),
        ],
        { type: "infobar", titleId: "u1", linkId: "l1" },
        {
          type: "infobar",
          title: "Ready?",
          buttonLabel: "Apply now",
          buttonUrl: "https://a.gov.sg",
        },
      ],
      [
        "accordion",
        [heading("Who can apply?"), paragraph("Anyone.")],
        { type: "accordion", titleId: "u1", unitIds: ["u2"] },
        { type: "accordion", summary: "Who can apply?" },
        "article",
      ],
      [
        "callout, with its heading in bold",
        [heading("Note"), paragraph("Closes on Friday")],
        { type: "callout", titleId: "u1", unitIds: ["u2"] },
        {
          type: "callout",
          content: {
            content: [
              { type: "paragraph", content: [{ text: "Note", marks: bold }] },
              { type: "paragraph" },
            ],
          },
        },
      ],
      [
        "blockquote",
        [paragraph("We did it"), paragraph("The Minister")],
        { type: "blockquote", descriptionId: "u1", titleId: "u2" },
        { type: "blockquote", quote: "We did it", source: "The Minister" },
      ],
      [
        "image, with a caption",
        [image("A park"), paragraph("The new park")],
        { type: "image", imageId: "u1", descriptionId: "u2" },
        {
          type: "image",
          src: "document-image:img1",
          alt: "A park",
          caption: "The new park",
        },
      ],
      [
        "imagegallery",
        [image("A park"), image("A tree")],
        {
          type: "imagegallery",
          items: [{ imageId: "u1" }, { imageId: "u2" }],
        },
        {
          type: "imagegallery",
          images: [{ alt: "A park" }, { alt: "A tree" }],
        },
      ],
      [
        "button",
        [paragraph(text("Apply", link("https://a.gov.sg")))],
        { type: "button", linkId: "l1" },
        { type: "button", buttonLabel: "Apply" },
      ],
      [
        "video, from a watch link",
        [
          paragraph(
            text(
              "Watch",
              link("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1"),
            ),
          ),
        ],
        { type: "video", linkId: "l1" },
        {
          type: "video",
          title: "Watch",
          url: "https://www.youtube.com/embed/dQw4w9WgXcQ",
        },
      ],
      [
        "map",
        [
          paragraph(
            text(
              "Map",
              link("https://www.google.com/maps/embed?pb=!1m18!2sen"),
            ),
          ),
        ],
        { type: "map", linkId: "l1" },
        { type: "map", title: "Map" },
      ],
      [
        "formsg",
        [
          paragraph(
            text("Form", link("https://form.gov.sg/5f0c3b8f1c9d440000000000")),
          ),
        ],
        { type: "formsg", linkId: "l1" },
        { type: "formsg", title: "Form" },
      ],
      [
        "table, from separate cells",
        [paragraph("Name"), paragraph("Fee"), paragraph("A"), paragraph("$1")],
        {
          type: "table",
          rows: [
            ["u1", "u2"],
            ["u3", "u4"],
          ],
        },
        {
          type: "prose",
          content: [
            {
              type: "table",
              content: [
                { content: [{ type: "tableHeader" }, { type: "tableHeader" }] },
                { content: [{ type: "tableCell" }, { type: "tableCell" }] },
              ],
            },
          ],
        },
      ],
    ]

    it("has a test and a prompt entry for every block editors can add", () => {
      const tested = new Set<string>(cases.map(([, , { type }]) => type))

      for (const layout of ["content", "article"] as const) {
        for (const type of ALLOWED_BLOCK_TYPES[layout]) {
          expect(getSystemPrompt(layout)).toMatch(
            new RegExp(`^- ${type}:`, "m"),
          )
          if (type !== "prose") expect(tested).toContain(type)
        }
      }
    })

    it.each(cases)("builds %s", (_, units, planned, expected, layout) => {
      const { blocks, failedBlockTypes } = build(units, block(planned), layout)

      expect(failedBlockTypes).toEqual([])
      expect(blocks).toHaveLength(1)
      expect(blocks[0]).toMatchObject(expected)
    })
  })

  describe("repairs", () => {
    it("ignores unknown IDs", () => {
      const { blocks } = build(
        [paragraph("One")],
        block({ type: "prose", unitIds: ["u9", "u1"] }),
      )

      expect(blocks).toMatchObject([{ type: "prose" }])
    })

    it("uses a repeated unit once", () => {
      const { blocks } = build([paragraph("One")], {
        blocks: [
          { type: "prose", unitIds: ["u1", "u1"] },
          { type: "callout", unitIds: ["u1"] },
        ],
      })

      expect(JSON.stringify(blocks).match(/One/g)).toHaveLength(1)
    })

    it("turns a block that the layout doesn't allow into prose", () => {
      const { blocks, reviewItems } = build(
        [heading("Title"), paragraph("A"), paragraph("B")],
        block({
          type: "steps",
          titleId: "u1",
          items: [{ titleId: "u2" }, { titleId: "u3" }],
        }),
        "article",
      )

      expect(blocks).toMatchObject([{ type: "prose" }])
      expect(reviewItems).toContainEqual({
        type: "blockAsText",
        blockType: "steps",
      })
    })

    it("turns a block that breaks its schema into prose", () => {
      const steps = Array.from({ length: 9 }, (_, i) => paragraph(`Do ${i}`))
      const { blocks, failedBlockTypes } = build(
        [heading("Title"), ...steps],
        block({
          type: "steps",
          titleId: "u1",
          items: steps.map((_, i) => ({ titleId: `u${i + 2}` })),
        }),
      )

      expect(failedBlockTypes).toEqual(["steps"])
      expect(blocks).toHaveLength(1)
      expect(blocks[0]).toMatchObject({ type: "prose" })
      expect(JSON.stringify(blocks)).toContain("Do 8")
    })

    it("turns a block into prose rather than lose a link", () => {
      const { blocks } = build(
        [
          heading("Title"),
          paragraph("See ", text("this", link("https://a.gov.sg"))),
        ],
        block({
          type: "infocols",
          titleId: "u1",
          items: [{ titleId: "u2" }],
        }),
      )

      expect(blocks).toMatchObject([{ type: "prose" }])
      expect(JSON.stringify(blocks)).toContain("https://a.gov.sg")
    })

    it("puts back forgotten text where it was", () => {
      const { blocks, reviewItems } = build(
        [paragraph("One"), paragraph("Two"), paragraph("Three")],
        block({ type: "prose", unitIds: ["u1", "u3"] }),
      )

      expect(JSON.stringify(blocks)).toMatch(/One.*Two.*Three/)
      expect(reviewItems).toContainEqual({ type: "addedAsText", text: "Two" })
    })

    it("reports text and images it leaves out", () => {
      const { blocks, reviewItems } = build([paragraph("Contents"), image()], {
        omitted: [{ unitId: "u1", reason: "table_of_contents" }],
        altTexts: [{ imageId: "u2", alt: "" }],
      })

      expect(blocks).toEqual([])
      expect(reviewItems).toContainEqual({ type: "leftOut", text: "Contents" })
      expect(reviewItems).toContainEqual({ type: "visualsNotAdded", count: 1 })
    })

    it("flags alt text and titles that the model wrote", () => {
      const { reviewItems } = build([image(), paragraph("Fast")], {
        blocks: [
          { type: "image", imageId: "u1" },
          {
            type: "infocols",
            generatedTitle: "Benefits",
            items: [{ titleId: "u2" }],
          },
        ],
        altTexts: [{ imageId: "u1", alt: "A park" }],
      })

      expect(reviewItems).toEqual(
        expect.arrayContaining([
          { type: "aiAltText", alt: "A park" },
          { type: "aiTitle", title: "Benefits" },
          { type: "aiSummary" },
        ]),
      )
    })

    it.each([{}, { generated: "a".repeat(501) }, { sourceId: "u9" }])(
      "keeps the default summary for %j",
      (summary) => {
        const { page, reviewItems } = build([paragraph("One")], { summary })

        expect(page.page).toMatchObject({
          contentPageHeader: { summary: "This is the page summary" },
        })
        expect(reviewItems).toContainEqual({ type: "missingSummary" })
      },
    )

    it("moves a summary from the document out of the page body", () => {
      const { page, blocks } = build(
        [paragraph("Opening"), paragraph("Rest")],
        {
          summary: { sourceId: "u1" },
        },
      )

      expect(page.page).toMatchObject({
        contentPageHeader: { summary: "Opening" },
      })
      expect(JSON.stringify(blocks)).not.toContain("Opening")
    })

    it("uses an article's date only if the document states it", () => {
      const units = [paragraph("Published on 3 March 2024")]

      const stated = build(
        units,
        { documentDate: { unitId: "u1", date: "2024-03-03" } },
        "article",
      )
      const invented = build(
        units,
        { documentDate: { unitId: "u1", date: "2024-05-09" } },
        "article",
      )

      expect(stated.page.page).toMatchObject({ date: "03/03/2024" })
      expect(invented.page.page).toMatchObject({
        date: format(new Date(), "dd/MM/yyyy"),
      })
    })

    it("falls back to plain text when there's no plan", () => {
      const { blocks, reviewItems } = build(
        [heading("Title", 4), paragraph("One"), image(), image("A park")],
        null,
      )

      expect(blocks).toMatchObject([
        { type: "prose", content: [{ attrs: { level: 2 } }, {}] },
        { type: "image", alt: "A park" },
      ])
      expect(reviewItems[0]).toEqual({ type: "pageAsText" })
      expect(reviewItems).toContainEqual({ type: "visualsNotAdded", count: 1 })
    })

    it("keeps a list's numbering when it's split", () => {
      const { blocks } = build(
        [list(listItem(text("A")), listItem(text("B")), listItem(text("C")))],
        {
          blocks: [
            { type: "callout", unitIds: ["u1.1"] },
            { type: "prose", unitIds: ["u1.2", "u1.3"] },
          ],
        },
      )

      expect(blocks[1]).toMatchObject({
        content: [{ type: "orderedList", attrs: { start: 2 } }],
      })
    })
  })

  it.each([0, 1_000, 2_000, 3_000])(
    "builds a valid, editable page that accounts for all text, whatever the plan (seeds from %i)",
    (firstSeed) => {
      const createReplayableRandom = (seed: number) => () => {
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
      }

      for (let seed = firstSeed; seed < firstSeed + 1_000; seed++) {
        const random = createReplayableRandom(seed)
        const int = (max: number) => Math.floor(random() * max)
        const pick = <T>(values: readonly T[]) =>
          values[int(values.length)] as T
        const many = <T>(max: number, create: (index: number) => T) =>
          Array.from({ length: int(max + 1) }, (_, index) => create(index))
        const maybe = <T>(create: () => T) =>
          random() < 0.6 ? create() : undefined

        let count = 0
        const words = () =>
          pick([
            `Text${count++} m²`,
            `① Item${count++}`,
            `Ⓐ\u0000 Odd${count++} \uD800`,
            `Long${count++} ${"word ".repeat(int(130))}`,
            "",
            "   ",
            "🅰🏻",
          ])
        const inline = () =>
          many(3, () =>
            random() < 0.15
              ? { type: "hardBreak" }
              : text(
                  words(),
                  pick([
                    undefined,
                    bold,
                    [{ type: "code" }],
                    link("https://a.gov.sg"),
                    link("javascript:alert(1)"),
                    link("https://youtu.be/dQw4w9WgXcQ"),
                  ]),
                ),
          )
        const randomParagraph = () => ({ type: "paragraph", content: inline() })
        const randomList = (depth: number): object => ({
          type: pick(["orderedList", "unorderedList"]),
          attrs: { start: pick([1, 5, "x", null]) },
          content: many(4, () => ({
            type: "listItem",
            content: [
              ...many(2, randomParagraph),
              ...(depth < 3 && random() < 0.3 ? [randomList(depth + 1)] : []),
            ],
          })),
        })
        const documentUnits = many(12, (index): DocumentUnit => {
          switch (int(7)) {
            case 0:
              return {
                type: "image",
                imageId: `img${index}`,
                alt: pick([undefined, "", "A park", "①"]),
              }
            case 1:
              return node({
                type: "heading",
                attrs: { level: int(9) },
                content: inline(),
              })
            case 2:
              return node(randomList(1))
            case 3:
              return node({
                type: "table",
                content: many(3, () => ({
                  type: "tableRow",
                  content: many(3, () => ({
                    type: pick(["tableHeader", "tableCell"]),
                    attrs: { colspan: pick([1, 2, -1, "2"]) },
                    content: [
                      random() < 0.2 ? randomList(1) : randomParagraph(),
                    ],
                  })),
                })),
              })
            case 4:
              return node(pick([null, 1, "x", [], {}, { type: "nope" }]))
            default:
              return node(randomParagraph())
          }
        })

        const { units } = cleanUnits(documentUnits)
        const id = () =>
          pick([
            `u${int(units.length + 2)}`,
            `u${int(units.length + 2)}.${int(4)}`,
            "",
            "nope",
          ])
        const layout = pick(["content", "article"] as const)
        const plan: Plan | null =
          random() < 0.05
            ? null
            : {
                summary: {
                  sourceId: maybe(id),
                  generated: maybe(() => pick(["Sum", "①", "x".repeat(600)])),
                },
                documentDate: maybe(() => ({
                  unitId: id(),
                  date: "2024-13-40",
                })),
                blocks: many(8, () => ({
                  type: pick([
                    ...ALLOWED_BLOCK_TYPES.content,
                    "table",
                  ] as const),
                  titleId: maybe(id),
                  generatedTitle: maybe(() => pick(["Title", "", "①"])),
                  descriptionId: maybe(id),
                  unitIds: maybe(() => many(4, id)),
                  imageId: maybe(id),
                  linkId: maybe(() => `l${int(5)}`),
                  items: maybe(() =>
                    many(7, () => ({
                      titleId: maybe(id),
                      descriptionId: maybe(id),
                      imageId: maybe(id),
                      linkId: maybe(() => `l${int(5)}`),
                    })),
                  ),
                  rows: maybe(() => many(3, () => many(3, id))),
                })),
                altTexts: many(4, () => ({
                  imageId: id(),
                  alt: pick(["A tree", "", "①"]),
                })),
                omitted: many(2, () => ({
                  unitId: id(),
                  reason: "header_or_footer" as const,
                })),
              }

        const { page, reviewItems, isPlainText } = assemblePage({
          layout,
          units,
          plan,
        })

        const context = `seed ${seed}: ${ajv.errorsText(validatePage.errors)}`
        expect(validatePage(page), context).toBe(true)
        expect(isPlainText, context).toBe(plan === null)

        ;(page.content as IsomerComponent[]).forEach(expectEditable)

        const getStrings = (value: unknown): string[] =>
          typeof value === "string"
            ? [value]
            : value && typeof value === "object"
              ? Object.entries(value).flatMap(([key, child]) =>
                  key === "type" || key === "href" ? [] : getStrings(child),
                )
              : []
        const squash = (value: string) => value.replace(/\s/g, "")
        const placed = squash(getStrings([page, reviewItems]).join(""))
        for (const unit of units) {
          if (unit.type !== "text") continue
          const parts =
            unit.node.type === "orderedList" ||
            unit.node.type === "unorderedList"
              ? unit.node.content.map(getNodeText)
              : unit.node.type === "table"
                ? unit.node.content.flatMap((row) =>
                    row.content.map(getNodeText),
                  )
                : [getNodeText(unit.node)]
          for (const part of parts) {
            expect(placed, `seed ${seed}`).toContain(squash(part))
          }
        }
      }
    },
    120_000,
  )
})

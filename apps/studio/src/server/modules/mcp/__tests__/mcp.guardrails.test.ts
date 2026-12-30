import type { IsomerSchema } from "@opengovsg/isomer-components"
import { PLACEHOLDER_IMAGE_FILENAME } from "~/features/editing-experience/components/constants"
import {
  createDefaultDateFilter,
  createDefaultTagCategory,
} from "~/features/editing-experience/components/form-builder/renderers/controls/constants"

import {
  createDefaultPage,
  createFolderIndexPage,
} from "../../page/page.service"
import { PAGE_BLOB } from "../../site/constants"
import {
  EDITABLE_LAYOUTS,
  getAllowedComponentTypes,
  getComponentExample,
  listComponents,
} from "../mcp.components"
import {
  findContentGuardrailViolation,
  haveCollectionFiltersChanged,
} from "../mcp.guardrails"
import { CONTENT_PAGE_EXAMPLE } from "../mcp.tools"

const SITE_ID = 7
const ASSET = `/${SITE_ID}/0b6c4c3e-5f0a-4c55-9d43-6c1f0f2f1a11/poster.png`
const OTHER_SITE_ASSET = `/8/0b6c4c3e-5f0a-4c55-9d43-6c1f0f2f1a11/poster.png`

const contentPage = (content: unknown[]) =>
  ({ ...CONTENT_PAGE_EXAMPLE, content }) as IsomerSchema

const prose = (content: unknown[]) => ({ type: "prose", content })
const paragraph = (text: Record<string, unknown>) => ({
  type: "paragraph",
  content: [{ type: "text", text: "Apply now", ...text }],
})

const check = (page: IsomerSchema, saved?: IsomerSchema) =>
  findContentGuardrailViolation(page, saved, SITE_ID)

// An agent fills in its own site's id where the examples show site 1.
const forTestSite = (block: unknown) =>
  JSON.parse(
    JSON.stringify(block).replaceAll("[resource:1:", `[resource:${SITE_ID}:`),
  ) as unknown

describe("mcp.guardrails", () => {
  // Agents copy these examples, so each must pass as new content.
  it.each(EDITABLE_LAYOUTS)("accepts every %s example block", (layout) => {
    // Arrange
    // Agents add blocks to pages that already exist; only content pages are
    // created through this connection.
    const pageExample = listComponents(layout).pageExample as IsomerSchema

    // Act
    const problems = getAllowedComponentTypes(layout)
      .map((type) => [
        type,
        check(
          {
            ...pageExample,
            content: [forTestSite(getComponentExample(type))],
          } as IsomerSchema,
          pageExample,
        ),
      ])
      .filter(([, problem]) => problem !== undefined)

    // Assert
    expect(problems).toEqual([])
  })

  it("accepts a saved page sent back unchanged, whatever it holds", () => {
    // Act
    const problem = check(PAGE_BLOB, PAGE_BLOB)

    // Assert
    expect(problem).toBeUndefined()
  })

  describe("rich text", () => {
    it.each([
      ["a code mark", prose([paragraph({ marks: [{ type: "code" }] })])],
      [
        "a bold heading",
        prose([
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Hi", marks: [{ type: "bold" }] }],
          },
        ]),
      ],
      [
        "heading level 6",
        prose([
          {
            type: "heading",
            attrs: { level: 6 },
            content: [{ type: "text", text: "Hi" }],
          },
        ]),
      ],
    ])("refuses %s, which the editor cannot open", (_, block) => {
      // Act
      const problem = check(contentPage([block]))

      // Assert
      expect(problem).toMatch(/\/content\/0/)
    })

    it("accepts a table in a prose block, whose editor has tables", () => {
      // Arrange
      const table = {
        type: "table",
        attrs: { caption: "Fees" },
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableHeader",
                content: [paragraph({})],
              },
            ],
          },
        ],
      }

      // Act / Assert
      expect(check(contentPage([prose([table])]))).toBeUndefined()
      expect(
        check(contentPage([prose([table, paragraph({ text: "Edited" })])])),
      ).toBeUndefined()
    })

    it("refuses a heading inside a callout, whose editor has none", () => {
      // Act
      const problem = check(
        contentPage([
          {
            type: "callout",
            content: prose([
              {
                type: "heading",
                attrs: { level: 2 },
                content: [{ type: "text", text: "Hi" }],
              },
            ]),
          },
        ]),
      )

      // Assert
      expect(problem).toMatch(/\/content\/0\/content/)
    })
  })

  describe("images", () => {
    const image = (src: string) => ({
      ...(getComponentExample("image") as Record<string, unknown>),
      src,
    })

    it("keeps a saved legacy image where it moves, but not as a copy", () => {
      // Arrange
      const legacy = image("https://example.com/poster.png")
      const other = image(ASSET)
      const saved = contentPage([legacy, other])

      // Act / Assert
      expect(check(contentPage([other, legacy]), saved)).toBeUndefined()
      expect(check(contentPage([legacy, other, legacy]), saved)).toMatch(
        /create_asset_upload/,
      )
    })

    it.each([ASSET, `/${PLACEHOLDER_IMAGE_FILENAME}`])("accepts %s", (src) => {
      expect(check(contentPage([image(src)]))).toBeUndefined()
    })

    it.each([
      "https://example.com/poster.png",
      "http://example.com/poster.png",
      OTHER_SITE_ASSET,
    ])("refuses %s", (src) => {
      expect(check(contentPage([image(src)]))).toMatch(/create_asset_upload/)
    })
  })

  describe("links", () => {
    const button = (buttonUrl: string) => ({
      ...(getComponentExample("button") as Record<string, unknown>),
      buttonUrl,
    })
    const proseLink = (href: string) =>
      prose([paragraph({ marks: [{ type: "link", attrs: { href } }] })])

    it.each([
      `[resource:${SITE_ID}:12]`,
      ASSET,
      "https://www.gov.sg",
      "mailto:help@gov.sg",
    ])("accepts %s", (href) => {
      expect(check(contentPage([button(href)]))).toBeUndefined()
      expect(check(contentPage([proseLink(href)]))).toBeUndefined()
    })

    it.each(["[resource:8:12]", "//evil.example"])("refuses %s", (href) => {
      expect(check(contentPage([button(href)]))).toMatch(/link/)
      expect(check(contentPage([proseLink(href)]))).toMatch(/link/)
    })

    it("refuses a card linking to another site's page", () => {
      // Arrange
      const infocards = getComponentExample("infocards") as {
        cards: Record<string, unknown>[]
      }
      const linked = (url: string) => ({
        ...infocards,
        cards: [{ ...infocards.cards[0], url }],
      })

      // Act / Assert
      expect(
        check(contentPage([linked(`[resource:${SITE_ID}:12]`)])),
      ).toBeUndefined()
      expect(check(contentPage([linked("[resource:8:12]")]))).toMatch(/link/)
    })

    it("refuses a collection block showing another site's collection", () => {
      // Arrange
      const homepage = listComponents("homepage").pageExample as IsomerSchema
      const block = (collectionReferenceLink: string) => ({
        ...(getComponentExample("collectionblock") as Record<string, unknown>),
        collectionReferenceLink,
      })
      const withBlock = (link: string) =>
        ({ ...homepage, content: [block(link)] }) as IsomerSchema

      // Act / Assert
      expect(
        check(withBlock(`[resource:${SITE_ID}:2]`), homepage),
      ).toBeUndefined()
      expect(check(withBlock("[resource:8:2]"), homepage)).toMatch(
        /collection on this site/,
      )
    })

    // The schema's link pattern already refuses http in block fields; prose
    // links are free text.
    it("refuses an http prose link", () => {
      expect(check(contentPage([proseLink("http://www.gov.sg")]))).toMatch(
        /link/,
      )
    })
  })

  it("refuses a date Studio cannot read, which renders as today", () => {
    // Arrange
    const article = createDefaultPage({ layout: "article" }) as IsomerSchema
    const withDate = (date: string) =>
      ({ ...article, page: { ...article.page, date } }) as IsomerSchema

    // Act / Assert
    expect(check(withDate("02/01/2026"), article)).toBeUndefined()
    expect(check(withDate("soon"), article)).toMatch(/\/page\/date/)
  })

  describe("hidden fields", () => {
    const heroWithStyle = (variant: string) => ({
      ...(PAGE_BLOB.content[0] as Record<string, unknown>),
      variant,
    })

    it("refuses a hero style the editor hides", () => {
      // Act
      const problem = check(
        { ...PAGE_BLOB, content: [heroWithStyle("searchbar")] } as IsomerSchema,
        PAGE_BLOB,
      )

      // Assert
      expect(problem).toMatch(/\/content\/0/)
    })

    it("lets the child pages block be hidden, as removing it in the editor does", () => {
      // Arrange
      const index = createFolderIndexPage("Grants") as IsomerSchema
      const hidden = {
        ...index,
        content: index.content.map((block) => ({ ...block, isHidden: true })),
      } as IsomerSchema

      // Act / Assert
      expect(check(hidden, index)).toBeUndefined()
    })
  })

  it("refuses changing a database page's dataset", () => {
    // Arrange
    const saved = createDefaultPage({ layout: "database" }) as IsomerSchema
    const page = JSON.parse(
      JSON.stringify(saved).replace(
        /d_[0-9a-f]+/,
        "d_0000000000000000000000000000000f",
      ),
    ) as IsomerSchema

    // Act / Assert
    expect(check(saved, saved)).toBeUndefined()
    expect(check(page, saved)).toMatch(/dataset/)
  })

  it("accepts the filters Studio's editor creates", () => {
    // Arrange
    const saved = {
      layout: "collection",
      page: { title: "News", subtitle: "", tagCategories: [] },
      content: [],
      version: "0.1.0",
    } as unknown as IsomerSchema
    const withFilters = {
      ...saved,
      page: {
        ...saved.page,
        tagCategories: [createDefaultTagCategory(), createDefaultDateFilter()],
      },
    } as unknown as IsomerSchema

    // Act / Assert
    expect(check(withFilters, saved)).toBeUndefined()
  })

  it("notices a change to collection filters", () => {
    // Arrange
    const saved = {
      layout: "collection",
      page: { title: "News", tagCategories: [] },
      content: [],
      version: "0.1.0",
    } as unknown as IsomerSchema
    const changed = {
      ...saved,
      page: {
        ...saved.page,
        tagCategories: [
          {
            id: "0b6c4c3e-5f0a-4c55-9d43-6c1f0f2f1a11",
            label: "Topic",
            options: [],
          },
        ],
      },
    } as unknown as IsomerSchema

    // Act / Assert
    expect(haveCollectionFiltersChanged(saved, saved)).toBe(false)
    expect(haveCollectionFiltersChanged(changed, saved)).toBe(true)
  })
})

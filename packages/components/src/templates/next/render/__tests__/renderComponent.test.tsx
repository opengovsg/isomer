import type { IsomerComponent } from "~/types"
import { polyfill } from "interweave-ssr"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeAll, describe, expect, it } from "vitest"
import { generateSiteConfig } from "~/stories/helpers/generateSiteConfig"

import { CONTENT_BLOCK_INDEX_ATTR } from "../contentBlockIndex"
import { renderComponent } from "../renderComponent"

beforeAll(() => polyfill())

const site = generateSiteConfig({
  siteMap: {
    id: "1",
    title: "Home",
    permalink: "/",
    lastModified: "",
    layout: "homepage",
    summary: "",
    children: [
      {
        id: "2",
        title: "Child Page",
        permalink: "/child",
        lastModified: "",
        layout: "content",
        summary: "Summary",
      },
    ],
  },
})

const SAMPLE_PROSE = {
  type: "prose" as const,
  content: [
    {
      type: "paragraph" as const,
      content: [{ type: "text" as const, text: "Hello" }],
    },
  ],
}

// Exhaustive map keyed by IsomerComponent["type"] so adding a new block type
// forces adding a fixture here and ensures its root stamps CONTENT_BLOCK_INDEX_ATTR.
const COMPONENT_FIXTURES: Record<IsomerComponent["type"], IsomerComponent> = {
  accordion: {
    type: "accordion",
    summary: "Question",
    details: SAMPLE_PROSE,
  },
  antiscambanner: {
    type: "antiscambanner",
  },
  audio: {
    type: "audio",
    title: "Podcast",
    url: "https://open.spotify.com/embed/episode/1234567890abcdef",
  },
  blockquote: {
    type: "blockquote",
    quote: "A quote",
    source: "Author",
  },
  button: {
    type: "button",
    alignment: "left",
    buttonLabel: "Click me",
    buttonUrl: "/child",
  },
  callout: {
    type: "callout",
    content: SAMPLE_PROSE,
  },
  childrenpages: {
    type: "childrenpages",
    variant: "boxes",
    showSummary: true,
    showThumbnail: false,
  },
  collectionblock: {
    type: "collectionblock",
    collectionReferenceLink: "",
    displayThumbnail: true,
    displayCategory: true,
    buttonLabel: "View all",
  },
  contactinformation: {
    type: "contactinformation",
    title: "Contact us",
    methods: [{ method: "email", label: "Email", values: ["a@example.com"] }],
  },
  contentpic: {
    type: "contentpic",
    content: SAMPLE_PROSE,
    imageSrc: "/image.png",
    imageAlt: "Image",
  },
  dynamiccomponentlist: {
    type: "dynamiccomponentlist",
    dataSource: { type: "dgs", resourceId: "d_test" },
    component: {
      type: "contactinformation",
      title: "[dgs:title]",
      methods: [],
    },
  },
  dynamicdatabanner: {
    type: "dynamicdatabanner",
    apiEndpoint: "https://example.com/api",
    data: [{ label: "Metric", key: "metric" }],
    errorMessage: [{ type: "text", text: "Unavailable" }],
  },
  formsg: {
    type: "formsg",
    title: "Feedback",
    url: "https://form.gov.sg/66c31f92f2950b4d168d0d65",
  },
  hero: {
    type: "hero",
    variant: "gradient",
    title: "Welcome",
    backgroundUrl: "/hero.png",
  },
  iframe: {
    type: "iframe",
    title: "Embed",
    content: '<iframe src="https://www.google.com/maps/embed?pb=1"></iframe>',
  },
  image: {
    type: "image",
    src: "/image.png",
    alt: "Image",
  },
  imagegallery: {
    type: "imagegallery",
    images: [{ src: "/image.png", alt: "Image" }],
  },
  infobar: {
    type: "infobar",
    title: "Info",
  },
  infocards: {
    type: "infocards",
    variant: "cardsWithImages",
    title: "Cards",
    cards: [
      {
        title: "Card 1",
        imageUrl: "/image.png",
        imageAlt: "Image",
      },
    ],
  },
  infocols: {
    type: "infocols",
    title: "Columns",
    infoBoxes: [{ title: "Box 1" }],
  },
  infopic: {
    type: "infopic",
    title: "Infopic",
    imageSrc: "/image.png",
    imageAlt: "Image",
  },
  keystatistics: {
    type: "keystatistics",
    title: "Stats",
    statistics: [{ label: "Users", value: "100" }],
  },
  logocloud: {
    type: "logocloud",
    title: "Partners",
    images: [{ src: "/logo.png", alt: "Logo" }],
  },
  map: {
    type: "map",
    title: "Map",
    url: "https://www.google.com/maps/embed?pb=1",
  },
  prose: SAMPLE_PROSE,
  steps: {
    type: "steps",
    title: "Steps",
    numberStyle: "numeral",
    steps: [{ title: "Step 1", description: "Do this" }],
  },
  video: {
    type: "video",
    title: "Video",
    url: "https://www.youtube.com/embed/dQw4w9WgXcQ",
  },
}

describe("renderComponent contentBlockIndex stamping", () => {
  it.each(Object.entries(COMPONENT_FIXTURES))(
    "stamps data-isomer-content-index on %s root when contentBlockIndex is passed",
    (_type, component) => {
      // Arrange / Act
      const htmlWithIndex = renderToStaticMarkup(
        renderComponent({
          component,
          contentBlockIndex: 7,
          layout: "homepage",
          site,
          permalink: "/",
          headingLevel: 2,
        }),
      )
      const htmlWithoutIndex = renderToStaticMarkup(
        renderComponent({
          component,
          layout: "homepage",
          site,
          permalink: "/",
          headingLevel: 2,
        }),
      )

      // Assert
      expect(htmlWithIndex).toContain(`${CONTENT_BLOCK_INDEX_ATTR}="7"`)
      expect(htmlWithoutIndex).not.toContain(CONTENT_BLOCK_INDEX_ATTR)
    },
  )

  it("stamps every top-level child of a prose block with the same contentBlockIndex", () => {
    // Arrange
    const prose: IsomerComponent = {
      type: "prose",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Heading" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Body" }],
        },
        {
          type: "orderedList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "One" }],
                },
              ],
            },
          ],
        },
        {
          type: "unorderedList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Bullet" }],
                },
              ],
            },
          ],
        },
        {
          type: "table",
          attrs: { caption: "Caption" },
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableCell",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
        { type: "divider" },
      ],
    }

    // Act
    const html = renderToStaticMarkup(
      renderComponent({
        component: prose,
        contentBlockIndex: 3,
        layout: "content",
        site,
        permalink: "/",
        headingLevel: 2,
      }),
    )

    // Assert
    const matches = html.match(
      new RegExp(`${CONTENT_BLOCK_INDEX_ATTR}="3"`, "g"),
    )
    expect(matches).toHaveLength(6)
  })

  it("does not stamp nested prose children inside Accordion", () => {
    // Arrange / Act
    const html = renderToStaticMarkup(
      renderComponent({
        component: COMPONENT_FIXTURES.accordion,
        contentBlockIndex: 2,
        layout: "content",
        site,
        permalink: "/",
        headingLevel: 2,
      }),
    )

    // Assert
    const matches = html.match(
      new RegExp(`${CONTENT_BLOCK_INDEX_ATTR}="2"`, "g"),
    )
    expect(matches).toHaveLength(1)
  })
})

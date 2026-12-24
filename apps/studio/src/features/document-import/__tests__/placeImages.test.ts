import type { IsomerSchema } from "@opengovsg/isomer-components"
import { schema } from "@opengovsg/isomer-components"
import { ajv } from "~/utils/ajv"

import { getUsedImageIds, placeImages } from "../placeImages"

const validate = ajv.compile<IsomerSchema>(schema)
const prose = {
  type: "prose",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Kept text" }] },
  ],
}
const src = (id: number) => `document-image:img${id}`
const page = {
  layout: "content",
  version: "0.1.0",
  page: { title: "A page", contentPageHeader: { summary: "Summary" } },
  content: [
    { type: "image", src: src(1), alt: "One" },
    { type: "contentpic", imageSrc: src(2), imageAlt: "Two", content: prose },
    {
      type: "imagegallery",
      images: [
        { src: src(3), alt: "Three" },
        { src: src(4), alt: "Four", caption: "A caption" },
      ],
    },
    {
      type: "infocards",
      title: "Cards",
      variant: "cardsWithImages",
      cards: [
        { title: "Card", imageUrl: src(5), imageAlt: "Five" },
        { title: "Card 2", imageUrl: src(6), imageAlt: "Six" },
      ],
    },
  ],
} as unknown as IsomerSchema

const pathsFor = (ids: number[]) =>
  new Map(ids.map((id) => [`img${id}`, `/1/uuid/img${id}.png`]))

describe("placeImages", () => {
  it("finds the images that the page uses", () => {
    expect(getUsedImageIds(page)).toEqual(
      [1, 2, 3, 4, 5, 6].map((id) => `img${id}`),
    )
  })

  it("puts every uploaded image in place", () => {
    const result = placeImages(page, pathsFor([1, 2, 3, 4, 5, 6]))

    expect(result.reviewItems).toEqual([])
    expect(JSON.stringify(result.page)).not.toContain("document-image:")
    expect(result.page.content).toHaveLength(4)
    expect(validate(result.page)).toBe(true)
  })

  it("keeps the text when images fail to upload, and reports them", () => {
    const result = placeImages(page, pathsFor([3, 5]))

    expect(result.page.content.map(({ type }) => type)).toEqual([
      "prose",
      "image",
      "infocards",
    ])
    expect(JSON.stringify(result.page)).toContain("Kept text")
    expect(JSON.stringify(result.page)).not.toContain("document-image:")
    expect(result.reviewItems).toEqual([
      { type: "leftOut", text: "A caption" },
      { type: "visualsNotAdded", count: 4 },
    ])
    expect(validate(result.page)).toBe(true)
  })
})

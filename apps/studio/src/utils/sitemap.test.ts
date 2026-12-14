import { describe, expect, it } from "vitest"
import { INDEX_PAGE_PERMALINK } from "~/constants/sitemap"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { getSitemapTree } from "./sitemap"

type Row = Parameters<typeof getSitemapTree>[1][number]

const row = (
  overrides: Partial<Row> & Pick<Row, "id" | "type" | "permalink">,
): Row =>
  ({
    title: "News",
    parentId: null,
    summary: "",
    firstImage: null,
    ...overrides,
  }) as Row

describe("getSitemapTree", () => {
  it("keeps one folder and the copy that has firstImage", () => {
    const stub = row({
      id: "folder",
      type: ResourceType.Folder,
      permalink: "news",
      summary: "",
      firstImage: null,
    })
    const withImage = row({
      id: "folder",
      type: ResourceType.Folder,
      permalink: "news",
      summary: "ignored",
      firstImage: { src: "/folder.jpg", alt: "Folder" },
    })
    const indexPage = row({
      id: "index",
      type: ResourceType.IndexPage,
      permalink: INDEX_PAGE_PERMALINK,
      parentId: "folder",
      title: "News index",
      summary: "From index",
      thumbnail: "/thumb.jpg",
    })
    const root = row({
      id: "root",
      type: ResourceType.RootPage,
      permalink: "/",
      title: "Home",
    })

    const sitemap = getSitemapTree(root, [stub, indexPage, withImage])
    const folder = sitemap.children?.[0]

    expect(sitemap.children).toHaveLength(1)
    expect(folder?.title).toBe("News index")
    expect(folder?.summary).toBe("From index")
    expect(folder?.image).toEqual({ src: "/thumb.jpg", alt: "" })
    expect(folder?.firstImage).toEqual({ src: "/folder.jpg", alt: "Folder" })
  })
})

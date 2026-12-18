import { describe, expect, it } from "vitest"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { getShowInFolderHref } from "../resource"

describe("getShowInFolderHref", () => {
  it("links to the folder that holds the resource", () => {
    // Arrange / Act
    const href = getShowInFolderHref({
      siteId: 1,
      resourceId: "10",
      parentId: "5",
      parentType: ResourceType.Folder,
    })

    // Assert
    expect(href).toBe("/sites/1/folders/5?highlight=10")
  })

  it("links to the collection that holds the resource", () => {
    // Arrange / Act
    const href = getShowInFolderHref({
      siteId: 1,
      resourceId: "10",
      parentId: "5",
      parentType: ResourceType.Collection,
    })

    // Assert
    expect(href).toBe("/sites/1/collections/5?highlight=10")
  })

  it.each([
    { parentId: null, parentType: null },
    { parentId: "5", parentType: ResourceType.RootPage },
  ])(
    "links to the site root when the parent is $parentType",
    ({ parentId, parentType }) => {
      // Arrange / Act
      const href = getShowInFolderHref({
        siteId: 1,
        resourceId: "10",
        parentId,
        parentType,
      })

      // Assert
      expect(href).toBe("/sites/1?highlight=10")
    },
  )
})

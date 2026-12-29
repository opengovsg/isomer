import { describe, expect, it } from "vitest"

import { sortSitesByName } from "../sortSitesByName"

const makeSite = (id: number, siteName: string) => ({
  id,
  config: { siteName },
})

describe("sortSitesByName", () => {
  it("sorts sites A–Z by name, ignoring case", () => {
    // Arrange
    const sites = [
      makeSite(1, "Ministry of Trade and Industry"),
      makeSite(2, "agency for Integrated Care"),
      makeSite(3, "Ministry of Health"),
      makeSite(4, "Building and Construction Authority"),
    ]

    // Act
    const result = sortSitesByName(sites)

    // Assert
    expect(result.map(({ id }) => id)).toEqual([2, 4, 3, 1])
  })

  it("sorts numbers in names in numeric order", () => {
    // Arrange
    const sites = [makeSite(1, "Site 10"), makeSite(2, "Site 2")]

    // Act
    const result = sortSitesByName(sites)

    // Assert
    expect(result.map(({ id }) => id)).toEqual([2, 1])
  })

  it("does not mutate the input list", () => {
    // Arrange: out of A–Z order, so an in-place sort would show
    const sites = [makeSite(1, "Zoo"), makeSite(2, "Apple")]

    // Act
    sortSitesByName(sites)

    // Assert
    expect(sites.map(({ id }) => id)).toEqual([1, 2])
  })

  it("still lists a site whose name is missing, as blank", () => {
    // Arrange: God mode can save a site config without a name
    const sites = [makeSite(1, "Ministry of Health"), { id: 2, config: {} }]

    // Act
    const result = sortSitesByName(sites)

    // Assert
    expect(result.map(({ id }) => id)).toEqual([2, 1])
  })
})

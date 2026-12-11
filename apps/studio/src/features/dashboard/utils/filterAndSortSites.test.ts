import { describe, expect, it } from "vitest"

import { filterAndSortSites } from "./filterAndSortSites"

const makeSite = (id: number, siteName: string) => ({
  id,
  config: { siteName },
})

describe("filterAndSortSites", () => {
  const sites = [
    makeSite(1, "Ministry of Trade and Industry"),
    makeSite(2, "agency for Integrated Care"),
    makeSite(3, "Ministry of Health"),
    makeSite(4, "Building and Construction Authority"),
  ]

  it("sorts sites A–Z by name, ignoring case, when there is no search term", () => {
    // Arrange / Act
    const result = filterAndSortSites(sites, "")

    // Assert
    expect(result.map(({ id }) => id)).toEqual([2, 4, 3, 1])
  })

  it("keeps only sites with a word starting with the search term, ignoring case", () => {
    // Arrange / Act
    const result = filterAndSortSites(sites, "MINISTRY")

    // Assert
    expect(result.map(({ id }) => id)).toEqual([3, 1])
  })

  it("ignores leading and trailing spaces in the search term", () => {
    // Arrange / Act
    const result = filterAndSortSites(sites, "  health ")

    // Assert
    expect(result.map(({ id }) => id)).toEqual([3])
  })

  it("matches the start of a word, not text in the middle of one", () => {
    // Arrange
    const sampleSites = [makeSite(1, "Sample Site")]

    // Act
    const midWordResult = filterAndSortSites(sampleSites, "ample")
    const wordStartResult = filterAndSortSites(sampleSites, "sam")

    // Assert
    expect(midWordResult).toEqual([])
    expect(wordStartResult.map(({ id }) => id)).toEqual([1])
  })

  it("matches every word in the search term, in any order", () => {
    // Arrange / Act
    const result = filterAndSortSites(sites, "health ministry")

    // Assert
    expect(result.map(({ id }) => id)).toEqual([3])
  })

  it("leaves out a site when any word in the search term doesn't match", () => {
    // Arrange / Act
    const result = filterAndSortSites(sites, "ministry finance")

    // Assert
    expect(result).toEqual([])
  })

  it("returns an empty list when nothing matches", () => {
    // Arrange / Act
    const result = filterAndSortSites(sites, "zzz")

    // Assert
    expect(result).toEqual([])
  })

  it("sorts numbers in names in numeric order", () => {
    // Arrange
    const numberedSites = [makeSite(1, "Site 10"), makeSite(2, "Site 2")]

    // Act
    const result = filterAndSortSites(numberedSites, "")

    // Assert
    expect(result.map(({ id }) => id)).toEqual([2, 1])
  })

  it("does not mutate the input list", () => {
    // Arrange
    const originalOrder = sites.map(({ id }) => id)

    // Act
    filterAndSortSites(sites, "")

    // Assert
    expect(sites.map(({ id }) => id)).toEqual(originalOrder)
  })
})

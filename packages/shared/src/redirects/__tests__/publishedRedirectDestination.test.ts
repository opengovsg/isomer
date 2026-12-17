import { publishedRedirectDestination } from "../publishedRedirectDestination"

describe("publishedRedirectDestination", () => {
  it.each([
    ["/about", "/about/"],
    ["/about/our-team", "/about/our-team/"],
  ])("adds a trailing slash to the page %s", (destination, expected) => {
    // Arrange / Act / Assert
    expect(publishedRedirectDestination(destination, "/old")).toBe(expected)
  })

  it.each([
    ["a path already ending in a slash", "/about/"],
    ["the homepage", "/"],
    ["a file path", "/files/report.pdf"],
    ["a path with a query string", "/search?q=1"],
    ["a path with a fragment", "/about#team"],
    ["an external URL", "https://example.com/about"],
  ])("leaves %s unchanged", (_, destination) => {
    // Arrange / Act / Assert
    expect(publishedRedirectDestination(destination, "/old")).toBe(destination)
  })

  it("leaves a wildcard's destination unchanged", () => {
    // Arrange / Act / Assert
    expect(publishedRedirectDestination("/about", "/old/*")).toBe("/about")
  })
})

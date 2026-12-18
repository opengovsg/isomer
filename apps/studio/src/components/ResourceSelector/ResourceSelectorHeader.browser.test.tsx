import { ThemeProvider } from "@opengovsg/design-system-react"
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { theme } from "~/theme"

import { SearchResultsCount } from "./ResourceSelectorHeader"

describe("SearchResultsCount", () => {
  afterEach(cleanup)

  it("says when only the first page of results is shown", () => {
    // Arrange - search returns its first 10 rows of 11 matches
    render(
      <ThemeProvider theme={theme}>
        <SearchResultsCount
          resultsCount={10}
          totalCount={11}
          searchQuery="press"
        />
      </ThemeProvider>,
    )

    // Assert
    expect(
      screen.getByText('Showing 10 of 11 results with "press" in title'),
    ).toBeTruthy()
  })

  it("gives the plain count when every result is shown", () => {
    render(
      <ThemeProvider theme={theme}>
        <SearchResultsCount
          resultsCount={1}
          totalCount={1}
          searchQuery="press"
        />
      </ThemeProvider>,
    )

    expect(screen.getByText('1 result with "press" in title')).toBeTruthy()
  })
})

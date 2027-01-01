import { describe, expect, it } from "vitest"

import { formatLongDate, formatShortDate, parseIsoDate } from "../localDate"

describe("localDate", () => {
  describe("parseIsoDate", () => {
    it("parses a valid YYYY-MM-DD string as local midnight", () => {
      // Arrange / Act
      const result = parseIsoDate("2026-09-27")

      // Assert
      expect(result).toStrictEqual(new Date(2026, 8, 27))
    })

    it.each([
      "2023-02-29",
      "2026-02-30",
      "2026-13-01",
      "2026-00-15",
      "2026-9-27",
      "2026-09-27T00:00:00.000Z",
      "not-a-date",
    ])("returns null for invalid ISO date %s", (input) => {
      // Arrange / Act / Assert
      expect(parseIsoDate(input)).toBeNull()
    })

    it("handles leap days and years below 100 without 1900 offset", () => {
      // Arrange / Act / Assert
      expect(parseIsoDate("2024-02-29")).toStrictEqual(new Date(2024, 1, 29))
      expect(parseIsoDate("0050-01-01")?.getFullYear()).toBe(50)
    })
  })

  it("formats long and short English dates matching published patterns", () => {
    // Arrange
    const date = new Date(2026, 8, 27)

    // Act / Assert
    expect(formatLongDate(date)).toBe("27 September 2026")
    expect(formatShortDate(date)).toBe("27 Sep 2026")
    expect(formatShortDate(date, false)).toBe("27 Sep")
  })
})

import { describe, expect, it } from "vitest"

import {
  createLocalDate,
  formatIsoDate,
  formatLongDate,
  formatShortDate,
  parseEnglishMonth,
  parseIsoDate,
} from "../localDate"

describe("localDate", () => {
  describe("parseIsoDate", () => {
    it("parses a valid YYYY-MM-DD string as local midnight", () => {
      // Arrange / Act
      const result = parseIsoDate("2026-09-27")

      // Assert
      expect(result).toStrictEqual(new Date(2026, 8, 27))
    })

    it.each([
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
      // Arrange / Act
      const leap = parseIsoDate("2024-02-29")
      const early = parseIsoDate("0050-01-01")

      // Assert
      expect(leap).toStrictEqual(new Date(2024, 1, 29))
      expect(early?.getFullYear()).toBe(50)
      expect(parseIsoDate("2023-02-29")).toBeNull()
    })
  })

  describe("format helpers", () => {
    it("formats ISO, long, and short English dates matching published patterns", () => {
      // Arrange
      const date = createLocalDate(2026, 8, 27)
      if (!date) {
        throw new Error("Expected valid date")
      }

      // Act / Assert
      expect(formatIsoDate(date)).toBe("2026-09-27")
      expect(formatLongDate(date)).toBe("27 September 2026")
      expect(formatShortDate(date)).toBe("27 Sep 2026")
      expect(formatShortDate(date, false)).toBe("27 Sep")
    })
  })

  describe("parseEnglishMonth", () => {
    it("matches short and full English month names case-insensitively", () => {
      // Arrange / Act / Assert
      expect(parseEnglishMonth("Jan")).toBe(0)
      expect(parseEnglishMonth("jan")).toBe(0)
      expect(parseEnglishMonth("September")).toBe(8)
      expect(parseEnglishMonth("MARCH")).toBe(2)
      expect(parseEnglishMonth("Sept")).toBeNull()
    })
  })
})

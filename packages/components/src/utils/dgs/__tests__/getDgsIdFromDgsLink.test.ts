import { describe, expect, it } from "vitest"

import { getDgsIdFromDgsLink } from "../getDgsIdFromDgsLink"

describe("getDgsIdFromDgsLink", () => {
  describe("valid DGS links", () => {
    it("should extract DGS ID from a simple DGS link", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:test123]")

      // Assert
      expect(result).toBe("test123")
    })

    it("should extract DGS ID with alphanumeric characters", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:abc123def]")

      // Assert
      expect(result).toBe("abc123def")
    })

    it("should extract DGS ID with underscores", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:test_id_123]")

      // Assert
      expect(result).toBe("test_id_123")
    })

    it("should extract DGS ID with mixed case", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:TestID123]")

      // Assert
      expect(result).toBe("TestID123")
    })
  })

  describe("invalid DGS links", () => {
    it("should return null for empty string", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("")

      // Assert
      expect(result).toBeNull()
    })

    it("should return null for text without DGS link", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("This is just regular text")

      // Assert
      expect(result).toBeNull()
    })

    it("should return null for malformed DGS link - missing closing bracket", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:test123")

      // Assert
      expect(result).toBeNull()
    })

    it("should return null for malformed DGS link - missing opening bracket", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("dgs:test123]")

      // Assert
      expect(result).toBeNull()
    })

    it("should return null for malformed DGS link - wrong prefix", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[link:test123]")

      // Assert
      expect(result).toBeNull()
    })

    it("should return null for DGS link with empty ID", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:]")

      // Assert
      expect(result).toBeNull()
    })

    it("should return null for DGS link with special characters in ID", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:test-123]")

      // Assert
      expect(result).toBeNull()
    })

    it("should return null for DGS link with spaces in ID", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:test 123]")

      // Assert
      expect(result).toBeNull()
    })
  })

  describe("edge cases", () => {
    it("should handle DGS link with only numbers", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:123456]")

      // Assert
      expect(result).toBe("123456")
    })

    it("should handle DGS link with only letters", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:abcdef]")

      // Assert
      expect(result).toBe("abcdef")
    })

    it("should handle DGS link with only underscores", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink("[dgs:___]")

      // Assert
      expect(result).toBe("___")
    })

    it("should handle very long DGS ID", () => {
      // Arrange
      const longId = "a".repeat(100)

      // Act
      const result = getDgsIdFromDgsLink(`[dgs:${longId}]`)

      // Assert
      expect(result).toBe(longId)
    })

    it("should handle DGS link with extra whitespace around brackets", () => {
      // Arrange / Act
      const result = getDgsIdFromDgsLink(" [dgs:test123] ")

      // Assert
      expect(result).toBe("test123")
    })
  })
})

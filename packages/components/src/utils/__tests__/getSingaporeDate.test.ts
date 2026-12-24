import { describe, expect, it } from "vitest"
import { getSingaporeDateYYYYMMDD } from "~/utils/getSingaporeDate"

describe("getSingaporeDateYYYYMMDD", () => {
  it("formats a known UTC instant as the Singapore calendar date", () => {
    // 2026-06-15 20:00 UTC = 2026-06-16 04:00 SGT
    // Arrange / Act
    const date = new Date("2026-06-15T20:00:00.000Z")

    // Assert
    expect(getSingaporeDateYYYYMMDD(date)).toEqual("2026-06-16")
  })

  it("keeps the UTC calendar date when still the same day in Singapore", () => {
    // 2026-06-15 12:00 UTC = 2026-06-15 20:00 SGT
    // Arrange / Act
    const date = new Date("2026-06-15T12:00:00.000Z")

    // Assert
    expect(getSingaporeDateYYYYMMDD(date)).toEqual("2026-06-15")
  })

  it("returns a yyyy-MM-dd string", () => {
    // Arrange / Act / Assert
    expect(getSingaporeDateYYYYMMDD()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

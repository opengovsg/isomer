import { describe, expect, it } from "vitest"

import { isCkanInternalColumn } from "../isCkanInternalColumn"

describe("isCkanInternalColumn", () => {
  it("should return true for _id", () => {
    // Arrange / Act / Assert
    expect(isCkanInternalColumn("_id")).toBe(true)
  })

  it("should return true for _full_text", () => {
    // Arrange / Act / Assert
    expect(isCkanInternalColumn("_full_text")).toBe(true)
  })

  it("should return false for regular column names", () => {
    // Arrange / Act / Assert
    expect(isCkanInternalColumn("employment_rate")).toBe(false)
    expect(isCkanInternalColumn("year")).toBe(false)
    expect(isCkanInternalColumn("value")).toBe(false)
  })

  it("should return false for partial matches", () => {
    // Arrange / Act / Assert
    expect(isCkanInternalColumn("_id_extra")).toBe(false)
    expect(isCkanInternalColumn("my_id")).toBe(false)
    expect(isCkanInternalColumn("full_text")).toBe(false)
  })

  it("should be case-sensitive", () => {
    // Arrange / Act / Assert
    expect(isCkanInternalColumn("_ID")).toBe(false)
    expect(isCkanInternalColumn("_Full_Text")).toBe(false)
  })
})

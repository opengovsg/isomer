import { describe, expect, it } from "vitest"

import { normaliseOtpInput } from "../normaliseOtpInput"

describe("normaliseOtpInput", () => {
  it.each([
    ["plain code", "JHDZRB", "JHDZRB"],
    ["lowercase input", "jhdzrb", "JHDZRB"],
    ["pasted prefix and hyphen", "MZS-JHDZRB", "JHDZRB"],
    [
      "pasted email format (NBSP and en dash)",
      "MZS\u00A0\u2013 JHDZRB",
      "JHDZRB",
    ],
    ["static OTP prefix", "OTP-123456", "123456"],
    ["whitespace and zero-width characters", "  JHD ZRB\u200B\n", "JHDZRB"],
    ["code starting with letters", "ABC234", "ABC234"],
    ["characters outside OTP alphabet", "J0DZRB", "J0DZRB"],
    ["partial input while typing", "JHD", "JHD"],
    ["input exceeding OTP length", "JHDZRBX", "JHDZRB"],
  ])("normalises %s", (_, input, expected) => {
    // Arrange / Act / Assert
    expect(normaliseOtpInput(input)).toBe(expected)
  })

  it.each([
    ["paste after existing text", "ABCMZS-JHDZRB", "ABCMZS"],
    ["extra copied text around the code", "Reference MZS – JHDZRB", "REFERE"],
    ["prefix from a different email", "KQP-JHDZRB", "JHDZRB"],
  ])("keeps the first characters for %s", (_, input, expected) => {
    // Arrange / Act / Assert
    expect(normaliseOtpInput(input)).toBe(expected)
  })

  it.each([
    ["typing into a full field", "ABCX234", "ABC234", "ABC234"],
    ["pasting into a full field", "ABC234MZS-JHDZRB", "ABC234", "ABC234"],
    ["pasting over a selected full field", "MZS – JHDZRB", "ABC234", "JHDZRB"],
    ["deleting from a full field", "ABC23", "ABC234", "ABC23"],
  ])("handles %s", (_, input, previous, expected) => {
    // Arrange / Act / Assert
    expect(normaliseOtpInput(input, previous)).toBe(expected)
  })
})

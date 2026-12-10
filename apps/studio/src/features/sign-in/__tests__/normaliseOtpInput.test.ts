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
    expect(normaliseOtpInput(input)).toBe(expected)
  })
})

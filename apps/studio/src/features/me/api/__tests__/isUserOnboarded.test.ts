import { describe, expect, it } from "vitest"

import type { isUserOnboardedProps } from "../isUserOnboarded"
import { isUserOnboarded as isUserOnboardedWithOptions } from "../isUserOnboarded"

const isUserOnboarded = (user: Omit<isUserOnboardedProps, "isPhoneRequired">) =>
  isUserOnboardedWithOptions({ ...user, isPhoneRequired: true })

describe("isUserOnboarded", () => {
  it("should return true for a name and an E.164 phone number from any country", () => {
    // Arrange
    const validUsers = [
      { name: "John Doe", phone: "+6591234567" },
      { name: "Jane Smith", phone: "+14155550123" },
      { name: "Bob Lee", phone: "+4915123456789" },
    ]

    // Act / Assert
    validUsers.forEach((user) => {
      expect(isUserOnboarded(user)).toBe(true)
    })
  })

  it("should return false when name is missing", () => {
    // Arrange
    const usersWithoutName = [
      { name: "", phone: "+6591234567" },
      { name: undefined, phone: "+6591234567" },
      { name: null, phone: "+6591234567" },
    ]

    // Act / Assert
    usersWithoutName.forEach((user) => {
      expect(isUserOnboarded(user as isUserOnboardedProps)).toBe(false)
    })
  })

  it("should return false when phone is missing", () => {
    // Arrange
    const usersWithoutPhone = [
      { name: "John Doe", phone: "" },
      { name: "Jane Smith", phone: undefined },
      { name: "Bob Lee", phone: null },
    ]

    // Act / Assert
    usersWithoutPhone.forEach((user) => {
      expect(isUserOnboarded(user as isUserOnboardedProps)).toBe(false)
    })
  })

  it("should return false for phone numbers not in E.164 format", () => {
    // Arrange
    const invalidUsers = [
      { name: "Test User", phone: "6591234567" }, // No "+"
      { name: "Test User", phone: "+0591234567" }, // Country code starts with 0
      { name: "Test User", phone: "+651234" }, // Too short
      { name: "Test User", phone: "+6512345678901234" }, // Too long
      { name: "Test User", phone: "+65 9123 4567" }, // Spaces
      { name: "Test User", phone: "+6591234567\n" }, // Trailing newline
      { name: "Test User", phone: "+65abcdefgh" }, // Letters
    ]

    // Act / Assert
    invalidUsers.forEach((user) => {
      expect(isUserOnboarded(user)).toBe(false)
    })
  })

  it("should treat a legacy 8-digit Singapore number as onboarded", () => {
    // Act / Assert
    expect(isUserOnboarded({ name: "John Doe", phone: "91234567" })).toBe(true)
  })

  it("should not require a phone when it cannot be set", () => {
    // Act
    const result = isUserOnboardedWithOptions({
      name: "John Doe",
      phone: "",
      isPhoneRequired: false,
    })

    // Assert
    expect(result).toBe(true)
  })
})

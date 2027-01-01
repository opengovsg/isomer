import { formatEnumLabel } from "../formatEnumLabel"

describe("formatEnumLabel", () => {
  it.each([
    ["Organization", "Organization"],
    ["GovernmentOrganization", "Government Organization"],
    ["EducationalOrganization", "Educational Organization"],
    ["NGO", "NGO"],
    ["facebook", "Facebook"],
  ])("formats %s as %s", (value, expected) => {
    // Arrange / Act / Assert
    expect(formatEnumLabel(value)).toBe(expected)
  })
})

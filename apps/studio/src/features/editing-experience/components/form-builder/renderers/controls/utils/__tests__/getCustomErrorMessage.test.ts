import { getCustomErrorMessage } from "../getCustomErrorMessage"

describe("getCustomErrorMessage", () => {
  it("should return 'cannot be empty' when error is 'is a required property'", () => {
    // Arrange / Act / Assert
    expect(getCustomErrorMessage("is a required property")).toBe(
      "cannot be empty",
    )
  })

  it("should return 'is not in the correct format' when error starts with 'must match pattern'", () => {
    // Arrange / Act / Assert
    expect(getCustomErrorMessage("must match pattern ^https?://")).toBe(
      "is not in the correct format",
    )
  })

  it("should return empty string when error is undefined", () => {
    // Arrange / Act / Assert
    expect(getCustomErrorMessage(undefined)).toBe("")
  })

  it("should return the original error message for other errors", () => {
    // Arrange / Act
    const error = "some other error"

    // Assert
    expect(getCustomErrorMessage(error)).toBe(error)
  })
})

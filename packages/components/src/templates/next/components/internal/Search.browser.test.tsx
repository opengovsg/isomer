import { fireEvent, render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"

import { SearchField } from "./Search"

const fieldGroupOf = (input: HTMLElement) => {
  const fieldGroup = input.parentElement
  if (!fieldGroup) {
    throw new Error("Expected the search input to have a field group")
  }
  return fieldGroup
}

describe("SearchField", () => {
  it("uses only the field group focus indicator", () => {
    const { getByRole } = render(
      <SearchField aria-label="Search" value="" onChange={vi.fn()} />,
    )
    const input = getByRole("searchbox")
    const fieldGroup = input.parentElement

    expect(fieldGroup).not.toBeNull()
    if (!fieldGroup) {
      throw new Error("Expected the search input to have a field group")
    }

    const unfocusedBoxShadow = getComputedStyle(fieldGroup).boxShadow

    fireEvent.focus(input)

    expect(["transparent", "rgba(0, 0, 0, 0)"]).toContain(
      getComputedStyle(input).outlineColor,
    )
    expect(fieldGroup.className).toContain("shadow-utility-feedback-info")
    expect(getComputedStyle(fieldGroup).boxShadow).not.toBe(unfocusedBoxShadow)
  })

  it("calls onChange with the typed value", () => {
    // Arrange
    const onChange = vi.fn()
    const { getByRole } = render(
      <SearchField aria-label="Search" value="" onChange={onChange} />,
    )

    // Act
    fireEvent.change(getByRole("searchbox"), { target: { value: "gazette" } })

    // Assert
    expect(onChange).toHaveBeenCalledWith("gazette")
  })

  it("clears the field and restores focus", () => {
    // Arrange
    const onChange = vi.fn()
    const { getByRole } = render(
      <SearchField aria-label="Search" value="gazette" onChange={onChange} />,
    )
    const input = getByRole("searchbox")

    // Act
    fireEvent.click(getByRole("button", { name: "Clear search field" }))

    // Assert
    expect(onChange).toHaveBeenCalledWith("")
    expect(document.activeElement).toBe(input)
  })

  it("disables the input and paints the disabled field group", () => {
    // Arrange
    const { getByRole } = render(
      <SearchField
        aria-label="Search"
        value="gazette"
        onChange={vi.fn()}
        isDisabled
      />,
    )
    const input = getByRole("searchbox")
    const fieldGroup = fieldGroupOf(input)

    // Assert
    expect(input.hasAttribute("disabled")).toBe(true)
    expect(input.getAttribute("aria-invalid")).toBeNull()
    expect(fieldGroup.className).toContain("border-gray-200")
    expect(fieldGroup.className).not.toContain("border-red-600")
  })

  it("marks the input invalid and paints the invalid field group", () => {
    // Arrange
    const { getByRole } = render(
      <SearchField aria-label="Search" value="" onChange={vi.fn()} isInvalid />,
    )
    const input = getByRole("searchbox")
    const fieldGroup = fieldGroupOf(input)

    // Assert
    expect(input.hasAttribute("disabled")).toBe(false)
    expect(input.getAttribute("aria-invalid")).toBe("true")
    expect(fieldGroup.className).toContain("border-red-600")
    expect(fieldGroup.className).not.toContain("border-gray-200")
  })

  it("keeps the field group focused when tabbing from the input to clear", async () => {
    // Arrange
    const { getByRole } = render(
      <SearchField aria-label="Search" value="gazette" onChange={vi.fn()} />,
    )
    const input = getByRole("searchbox")
    const clear = getByRole("button", { name: "Clear search field" })
    const fieldGroup = fieldGroupOf(input)

    // Act
    await userEvent.click(input)

    // Assert
    expect(document.activeElement).toBe(input)
    expect(fieldGroup.className).toContain("shadow-utility-feedback-info")

    // Act
    await userEvent.tab()

    // Assert
    expect(document.activeElement).toBe(clear)
    expect(fieldGroup.className).toContain("shadow-utility-feedback-info")
  })
})

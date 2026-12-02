import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { useTabContainment } from "../useTabContainment"

describe("useTabContainment", () => {
  let container: HTMLDivElement

  beforeEach(() => {
    ;(
      globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
  })

  afterEach(() => {
    container.remove()
  })

  it("wraps Tab from the last focusable to the first", () => {
    // Arrange
    const first = document.createElement("button")
    first.textContent = "first"
    const last = document.createElement("button")
    last.textContent = "last"
    container.append(first, last)

    const containerRef = { current: container }
    renderHook(() => useTabContainment(containerRef, true))

    // Act
    act(() => {
      last.focus()
    })
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
      )
    })

    // Assert
    expect(document.activeElement).toBe(first)
  })

  it("wraps Shift+Tab from the first focusable to the last", () => {
    // Arrange
    const first = document.createElement("button")
    const last = document.createElement("button")
    container.append(first, last)

    const containerRef = { current: container }
    renderHook(() => useTabContainment(containerRef, true))

    // Act
    act(() => {
      first.focus()
    })
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey: true,
          bubbles: true,
        }),
      )
    })

    // Assert
    expect(document.activeElement).toBe(last)
  })

  it("does not trap Tab when focus is outside the container", () => {
    // Arrange
    const inside = document.createElement("button")
    container.append(inside)
    const outside = document.createElement("button")
    document.body.append(outside)

    const containerRef = { current: container }
    renderHook(() => useTabContainment(containerRef, true))

    // Act
    act(() => {
      outside.focus()
    })
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
      )
    })

    // Assert
    expect(document.activeElement).toBe(outside)

    outside.remove()
  })
})

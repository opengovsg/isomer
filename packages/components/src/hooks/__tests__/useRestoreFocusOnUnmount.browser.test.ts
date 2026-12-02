import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { useRestoreFocusOnUnmount } from "../useRestoreFocusOnUnmount"

describe("useRestoreFocusOnUnmount", () => {
  let trigger: HTMLButtonElement

  beforeEach(() => {
    ;(
      globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
    trigger = document.createElement("button")
    document.body.append(trigger)
    trigger.focus()
  })

  afterEach(() => {
    trigger.remove()
  })

  it("restores focus to the element focused on mount when the hook unmounts", () => {
    // Arrange
    const { unmount } = renderHook(() => useRestoreFocusOnUnmount())
    const other = document.createElement("button")
    document.body.append(other)

    // Act
    act(() => {
      other.focus()
    })
    unmount()

    // Assert
    expect(document.activeElement).toBe(trigger)

    other.remove()
  })
})

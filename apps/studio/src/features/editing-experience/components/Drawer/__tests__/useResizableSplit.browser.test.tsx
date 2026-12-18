import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { useResizableSplit } from "../useResizableSplit"

const CONTAINER_WIDTH = 1000

const Harness = () => {
  const { containerRef, firstPanePercent, isDragging, separatorProps } =
    useResizableSplit()

  return (
    <div
      ref={containerRef}
      style={{ display: "flex", width: `${CONTAINER_WIDTH}px` }}
    >
      <div
        data-testid="first-pane"
        data-dragging={isDragging}
        style={{ flexBasis: `${firstPanePercent}%` }}
      />
      <div {...separatorProps} />
    </div>
  )
}

const renderSplit = () => {
  render(<Harness />)
  const separator = screen.getByRole("separator", { name: "Resize panes" })
  const left = separator.parentElement!.getBoundingClientRect().left
  return { separator, left }
}

describe("useResizableSplit", () => {
  it("starts with the panes split evenly", () => {
    // Arrange / Act
    const { separator } = renderSplit()

    // Assert
    expect(separator.getAttribute("aria-valuenow")).toBe("50")
  })

  it("resizes the panes to follow a drag of the separator", () => {
    // Arrange
    const { separator, left } = renderSplit()

    fireEvent.pointerDown(separator, { clientX: left + 500 })
    fireEvent.pointerMove(window, { clientX: left + 300 })

    // Act
    fireEvent.pointerUp(window)

    // Assert
    expect(separator.getAttribute("aria-valuenow")).toBe("30")
    expect(screen.getByTestId("first-pane").dataset.dragging).toBe("false")
  })

  it("stops resizing once the drag ends", () => {
    // Arrange
    const { separator, left } = renderSplit()

    fireEvent.pointerDown(separator, { clientX: left + 500 })
    fireEvent.pointerUp(window)

    // Act
    fireEvent.pointerMove(window, { clientX: left + 200 })

    // Assert
    expect(separator.getAttribute("aria-valuenow")).toBe("50")
  })

  it("keeps both panes at least 10% wide", () => {
    // Arrange
    const { separator, left } = renderSplit()

    fireEvent.pointerDown(separator, { clientX: left + 500 })

    // Act
    fireEvent.pointerMove(window, { clientX: left - 100 })

    // Assert
    expect(separator.getAttribute("aria-valuenow")).toBe("10")

    // Arrange / Act
    fireEvent.pointerMove(window, { clientX: left + CONTAINER_WIDTH + 100 })

    // Assert
    expect(separator.getAttribute("aria-valuenow")).toBe("90")
  })

  it("resizes with the arrow keys", () => {
    // Arrange
    const { separator } = renderSplit()

    // Act
    fireEvent.keyDown(separator, { key: "ArrowLeft" })

    // Assert
    expect(separator.getAttribute("aria-valuenow")).toBe("45")

    // Arrange
    fireEvent.keyDown(separator, { key: "ArrowRight" })

    // Act
    fireEvent.keyDown(separator, { key: "ArrowRight" })

    // Assert
    expect(separator.getAttribute("aria-valuenow")).toBe("55")
  })
})

import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { afterEach, describe, expect, it } from "vitest"

import { useRestoreFocusOnUnmount } from "../useRestoreFocusOnUnmount"

const Panel = ({ onClose }: { onClose: () => void }) => {
  useRestoreFocusOnUnmount()
  return (
    <div>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  )
}

const Harness = () => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setIsOpen(true)}>
        Trigger
      </button>
      <button type="button" onClick={() => setIsOpen(false)}>
        Other
      </button>
      {isOpen && <Panel onClose={() => setIsOpen(false)} />}
    </div>
  )
}

describe("useRestoreFocusOnUnmount", () => {
  afterEach(() => {
    cleanup()
  })

  it("restores focus to the trigger when closing from inside the panel", () => {
    // Arrange
    render(<Harness />)
    const trigger = screen.getByRole("button", { name: "Trigger" })
    trigger.focus()
    fireEvent.click(trigger)
    const closeButton = screen.getByRole("button", { name: "Close" })
    closeButton.focus()

    // Act
    fireEvent.click(closeButton)

    // Assert
    expect(document.activeElement).toBe(trigger)
  })

  it("does not steal focus when focus moved to another element before unmount", () => {
    // Arrange
    render(<Harness />)
    const trigger = screen.getByRole("button", { name: "Trigger" })
    const other = screen.getByRole("button", { name: "Other" })
    trigger.focus()
    fireEvent.click(trigger)

    // Act
    other.focus()
    fireEvent.click(other)

    // Assert
    expect(document.activeElement).toBe(other)
  })

  it("does not throw if the trigger is disconnected before unmount", () => {
    // Arrange
    const trigger = document.createElement("button")
    document.body.append(trigger)
    trigger.focus()
    const { unmount } = render(<Panel onClose={() => undefined} />)
    trigger.remove()

    // Act / Assert
    expect(() => unmount()).not.toThrow()
  })
})

import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { createPortal } from "react-dom"
import { describe, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"

import { FilterDialog } from "../FilterDialog"

describe("FilterDialog", () => {
  it("does not close when clicking the dialog panel margin outside the header", () => {
    // Arrange
    const onClose = vi.fn()
    render(
      <FilterDialog isOpen onClose={onClose}>
        <div>Body</div>
      </FilterDialog>,
    )
    const dialog = screen.getByRole("dialog", { name: "Filters" })
    const panel = dialog.firstElementChild

    // Act
    expect(panel).not.toBeNull()
    fireEvent.click(panel!)

    // Assert
    expect(onClose).not.toHaveBeenCalled()
  })

  it("calls onClose only once when closed via the close button", async () => {
    // Arrange
    const onClose = vi.fn()
    const Controlled = () => {
      const [isOpen, setOpen] = useState(true)
      return (
        <FilterDialog
          isOpen={isOpen}
          onClose={() => {
            onClose()
            setOpen(false)
          }}
        >
          <div>Body</div>
        </FilterDialog>
      )
    }
    render(<Controlled />)

    // Act
    await userEvent.click(
      screen.getByRole("button", { name: "Close filter menu" }),
    )

    // Assert
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("ignores a queued native close event when reopened immediately", async () => {
    // Arrange
    const onClose = vi.fn()
    const { rerender } = render(
      <FilterDialog isOpen onClose={onClose}>
        <div>Body</div>
      </FilterDialog>,
    )

    // Act
    rerender(
      <FilterDialog isOpen={false} onClose={onClose}>
        <div>Body</div>
      </FilterDialog>,
    )
    rerender(
      <FilterDialog isOpen onClose={onClose}>
        <div>Body</div>
      </FilterDialog>,
    )
    await new Promise((resolve) => window.setTimeout(resolve, 50))

    // Assert
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog", { name: "Filters" })).toHaveProperty(
      "open",
      true,
    )
  })

  it("keeps the dialog open on Escape in a date input rendered inside an iframe", () => {
    // Arrange
    const iframe = document.createElement("iframe")
    document.body.appendChild(iframe)
    const iframeDoc = iframe.contentDocument
    const iframeWin = iframe.contentWindow as
      | (Window & typeof globalThis)
      | null
    expect(iframeDoc).not.toBeNull()
    expect(iframeWin).not.toBeNull()
    const mountNode = iframeDoc!.createElement("div")
    iframeDoc!.body.appendChild(mountNode)
    const onClose = vi.fn()

    try {
      render(
        createPortal(
          <FilterDialog isOpen onClose={onClose}>
            <input type="date" aria-label="From" />
          </FilterDialog>,
          mountNode,
        ),
      )
      const dialog = iframeDoc!.querySelector("dialog")
      const dateInput =
        iframeDoc!.querySelector<HTMLInputElement>('input[type="date"]')
      expect(dialog).not.toBeNull()
      expect(dateInput).not.toBeNull()
      dateInput!.focus()

      // Act
      const escapeEvent = new iframeWin!.KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      })
      dateInput!.dispatchEvent(escapeEvent)

      // Assert
      expect(escapeEvent.defaultPrevented).toBe(true)
      expect(dialog!.open).toBe(true)
      expect(onClose).not.toHaveBeenCalled()
    } finally {
      iframe.remove()
    }
  })
})

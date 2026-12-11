import { render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"

import { useFilterDialog } from "../useFilterDialog"

const Probe = ({ initialOpen = false }: { initialOpen?: boolean }) => {
  const [isOpen, setOpen] = useState(initialOpen)
  const dialog = useFilterDialog(isOpen)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {dialog.isMounted ? (
        <dialog ref={dialog.ref}>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </dialog>
      ) : null}
    </>
  )
}

describe("useFilterDialog", () => {
  it("does not mount the dialog while initially closed", () => {
    // Arrange / Act
    render(<Probe />)

    // Assert
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("opens immediately when initially open", () => {
    // Arrange / Act
    render(<Probe initialOpen />)

    // Assert
    expect(screen.getByRole("dialog")).toHaveProperty("open", true)
  })

  it("opens a modal dialog", async () => {
    // Arrange
    render(<Probe />)

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Open" }))

    // Assert
    expect(screen.getByRole("dialog")).toHaveProperty("open", true)
  })

  it("unmounts the dialog after it closes", async () => {
    // Arrange
    render(<Probe />)
    await userEvent.click(screen.getByRole("button", { name: "Open" }))

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Close" }))

    // Assert
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("reopens after unmounting on close", async () => {
    // Arrange
    render(<Probe />)
    await userEvent.click(screen.getByRole("button", { name: "Open" }))
    await userEvent.click(screen.getByRole("button", { name: "Close" }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Open" }))

    // Assert
    expect(screen.getByRole("dialog")).toHaveProperty("open", true)
  })

  it("cancels the pending unmount when reopened before the close delay elapses", async () => {
    // Arrange
    const Controlled = ({ isOpen }: { isOpen: boolean }) => {
      const dialog = useFilterDialog(isOpen)
      return dialog.isMounted ? <dialog ref={dialog.ref}>Filters</dialog> : null
    }
    const { rerender } = render(<Controlled isOpen />)

    // Act
    rerender(<Controlled isOpen={false} />)
    rerender(<Controlled isOpen />)
    await new Promise((resolve) => window.setTimeout(resolve, 400))

    // Assert
    expect(screen.getByRole("dialog")).toHaveProperty("open", true)
  })

  it("locks root scroll while open", async () => {
    // Arrange
    document.documentElement.style.overflow = "auto"
    render(<Probe />)

    try {
      // Act
      await userEvent.click(screen.getByRole("button", { name: "Open" }))

      // Assert
      expect(document.documentElement.style.overflow).toBe("hidden")
    } finally {
      document.documentElement.style.overflow = ""
    }
  })

  it("restores the prior root overflow on close", async () => {
    // Arrange
    document.documentElement.style.overflow = "auto"
    render(<Probe />)
    await userEvent.click(screen.getByRole("button", { name: "Open" }))

    try {
      // Act
      await userEvent.click(screen.getByRole("button", { name: "Close" }))

      // Assert
      expect(document.documentElement.style.overflow).toBe("auto")
    } finally {
      document.documentElement.style.overflow = ""
    }
  })
})

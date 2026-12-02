import { render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"

import { useFilterDialog } from "../useFilterDialog"

const Probe = () => {
  const [isOpen, setOpen] = useState(false)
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
})

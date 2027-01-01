import type { ComponentProps } from "react"
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { TAG_CATEGORY_TYPE } from "~/types/constants"

import { Filter } from "../Filter"

const DATE_FILTER = {
  id: "event-date",
  label: "Event date",
  type: TAG_CATEGORY_TYPE.Date,
  items: [{ id: "upcoming", label: "Upcoming", count: 3 }],
}

const renderDateFilter = (
  overrides: Partial<ComponentProps<typeof Filter>> = {},
) => {
  const setAppliedFilters = vi.fn()
  render(
    <Filter
      filters={[DATE_FILTER]}
      appliedFilters={[]}
      setAppliedFilters={setAppliedFilters}
      handleFilterToggle={vi.fn()}
      handleClearFilter={vi.fn()}
      {...overrides}
    />,
  )
  return { setAppliedFilters }
}

const openMobileDrawer = () => {
  fireEvent.click(screen.getByRole("button", { name: /filter results/i }))
  return screen.findByRole("dialog", { name: "Filters" })
}

describe("Filter", () => {
  it("uses a space-free panel id for aria-controls when the filter id is a label", async () => {
    // Arrange
    render(
      <Filter
        filters={[
          {
            id: "Assurance Level",
            label: "Assurance Level",
            items: [{ id: "gold", label: "Gold", count: 1 }],
          },
        ]}
        appliedFilters={[]}
        setAppliedFilters={vi.fn()}
        handleFilterToggle={vi.fn()}
        handleClearFilter={vi.fn()}
      />,
    )

    // Act
    const dialog = await openMobileDrawer()
    const sectionButton = within(dialog).getByRole("button", {
      name: "Assurance Level",
      expanded: true,
    })
    const panelId = sectionButton.getAttribute("aria-controls")

    // Assert
    expect(panelId).toBe("drawer-filter-panel-Assurance%20Level")
    expect(panelId).not.toMatch(/\s/)
    expect(document.getElementById(panelId!)).not.toBeNull()
  })

  it("exposes the date section as an expanded disclosure, not a label inside the button", async () => {
    // Arrange
    renderDateFilter()

    // Act
    const dialog = await openMobileDrawer()

    // Assert
    const sectionButton = within(dialog).getByRole("button", {
      name: "Event date",
      expanded: true,
    })
    expect(sectionButton.querySelector("label")).toBeNull()
    expect(sectionButton.getAttribute("aria-controls")).toBeTruthy()
  })

  it("applies staged date filters when the drawer form is submitted", async () => {
    // Arrange
    const { setAppliedFilters } = renderDateFilter()
    const dialog = await openMobileDrawer()
    fireEvent.change(within(dialog).getByLabelText("From"), {
      target: { value: "2026-04-05" },
    })
    const applyButton = within(dialog).getByRole("button", {
      name: "Apply filters",
    })
    const form = applyButton.closest("form")

    // Act
    expect(applyButton.getAttribute("type")).toBe("submit")
    expect(form).not.toBeNull()
    fireEvent.submit(form!)

    // Assert
    expect(setAppliedFilters).toHaveBeenCalledExactlyOnceWith([
      {
        id: "event-date",
        items: [],
        dateRange: { start: "2026-04-05" },
      },
    ])
  })

  it("closes the drawer when Escape is pressed", async () => {
    // Arrange
    renderDateFilter()
    await openMobileDrawer()

    // Act
    await userEvent.keyboard("{Escape}")

    // Assert
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("closes the drawer when the backdrop is clicked", async () => {
    // Arrange
    renderDateFilter()
    const dialog = await openMobileDrawer()

    // Act
    fireEvent.click(dialog)

    // Assert
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("does not close the drawer when Escape is pressed in a date field", async () => {
    // Arrange
    renderDateFilter()
    const dialog = await openMobileDrawer()
    const from = within(dialog).getByLabelText("From")

    // Act
    await userEvent.click(from)
    await userEvent.keyboard("{Escape}")

    // Assert
    expect(screen.getByRole("dialog", { name: "Filters" })).toBe(dialog)
  })

  it("closes the drawer when the close button is clicked and restores focus to the trigger", async () => {
    // Arrange
    renderDateFilter()
    const trigger = screen.getByRole("button", { name: /filter results/i })
    await userEvent.click(trigger)
    const dialog = await screen.findByRole("dialog", { name: "Filters" })

    // Act
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Close filter menu" }),
    )

    // Assert
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    expect(document.activeElement).toBe(trigger)
  })

  it("keeps the drawer open when clicking inside the filter form", async () => {
    // Arrange
    renderDateFilter()
    const dialog = await openMobileDrawer()

    // Act
    await userEvent.click(within(dialog).getByText(/Upcoming/i))

    // Assert
    expect(screen.getByRole("dialog", { name: "Filters" })).toBe(dialog)
  })

  it("discards unapplied staged edits when closed and reopened", async () => {
    // Arrange
    renderDateFilter()
    const dialog = await openMobileDrawer()
    fireEvent.change(within(dialog).getByLabelText("From"), {
      target: { value: "2026-04-05" },
    })

    // Act
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Close filter menu" }),
    )
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    const reopened = await openMobileDrawer()

    // Assert
    expect(within(reopened).getByLabelText("From")).toHaveProperty("value", "")
  })

  it("keeps the drawer open when clicking the margin beside its header", async () => {
    // Arrange
    renderDateFilter()
    const dialog = await openMobileDrawer()

    // Act
    await userEvent.click(dialog, { position: { x: 5, y: 80 } })

    // Assert
    expect(dialog).toHaveProperty("open", true)
  })

  it("stays open when reopened before the close transition ends", async () => {
    // Arrange
    renderDateFilter()
    const dialog = await openMobileDrawer()

    // Act
    fireEvent.click(dialog)
    fireEvent.click(screen.getByRole("button", { name: /filter results/i }))
    await new Promise((resolve) => window.setTimeout(resolve, 400))

    // Assert
    expect(screen.getByRole("dialog", { name: "Filters" })).toHaveProperty(
      "open",
      true,
    )
  })

  it("locks page scroll only while the drawer is open", async () => {
    // Arrange
    renderDateFilter()

    // Act
    const dialog = await openMobileDrawer()
    const overflowWhileOpen = document.body.style.overflow
    fireEvent.click(dialog)

    // Assert
    expect(overflowWhileOpen).toBe("hidden")
    expect(document.body.style.overflow).toBe("")
  })

  it("closes the drawer when the viewport grows to desktop width", async () => {
    // Arrange
    renderDateFilter()
    await openMobileDrawer()

    try {
      // Act
      await page.viewport(1280, 800)

      // Assert
      await waitFor(() => {
        expect(document.querySelector("dialog")).toBeNull()
      })
      expect(document.body.style.overflow).toBe("")
    } finally {
      await page.viewport(414, 896)
    }
  })
})

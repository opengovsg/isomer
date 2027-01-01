import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"

import { NavItem } from "../NavItem"

describe("NavItem megamenu Tab containment", () => {
  beforeEach(() => {
    render(
      <ul>
        <NavItem
          name="About"
          url="/about"
          items={[
            { name: "Team", url: "/team" },
            { name: "Careers", url: "/careers" },
          ]}
          isOpen
          onClick={vi.fn()}
          onCloseMegamenu={vi.fn()}
        />
      </ul>,
    )
  })

  afterEach(() => {
    cleanup()
  })

  it("moves Tab through the panel and wraps from the last control to the first", async () => {
    // Arrange
    screen.getByRole("link", { name: "Team" }).focus()

    // Act / Assert
    await userEvent.tab()
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "Careers" }),
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "About" }),
    )
  })

  it("wraps Shift+Tab from the first control to the last", async () => {
    // Arrange
    screen.getByRole("link", { name: "About" }).focus()

    // Act
    await userEvent.tab({ shift: true })

    // Assert
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "Careers" }),
    )
  })

  it("continues Tab from the focused link after clicking non-focusable content", async () => {
    // Arrange
    screen.getByRole("link", { name: "Team" }).focus()
    const heading = screen.getByRole("heading", { name: "About" })
    await userEvent.click(heading.parentElement!.parentElement!)

    // Act
    await userEvent.tab()

    // Assert
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "Careers" }),
    )
  })

  it("ignores Tab when modifier keys are held", () => {
    // Arrange
    const last = screen.getByRole("link", { name: "Careers" })
    last.focus()

    // Act
    const wasNotPrevented = fireEvent.keyDown(last, {
      key: "Tab",
      ctrlKey: true,
    })

    // Assert
    expect(wasNotPrevented).toBe(true)
    expect(document.activeElement).toBe(last)
  })

  it("does not intercept Tab on the trigger", () => {
    // Arrange
    const trigger = screen.getByRole("button", { name: "About" })
    trigger.focus()

    // Act
    const wasNotPrevented = fireEvent.keyDown(trigger, { key: "Tab" })

    // Assert
    expect(wasNotPrevented).toBe(true)
    expect(document.activeElement).toBe(trigger)
  })
})

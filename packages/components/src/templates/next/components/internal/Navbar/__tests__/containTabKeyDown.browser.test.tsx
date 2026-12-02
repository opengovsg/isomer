import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { containTabKeyDown } from "../containTabKeyDown"

describe("containTabKeyDown", () => {
  afterEach(() => {
    cleanup()
  })

  it("wraps Tab from the last focusable to the first", () => {
    // Arrange
    render(
      <div onKeyDown={containTabKeyDown}>
        <button type="button">First</button>
        <a href="/middle">Middle</a>
        <button type="button">Last</button>
      </div>,
    )
    const first = screen.getByRole("button", { name: "First" })
    const last = screen.getByRole("button", { name: "Last" })
    last.focus()

    // Act
    fireEvent.keyDown(last, { key: "Tab" })

    // Assert
    expect(document.activeElement).toBe(first)
  })

  it("wraps Shift+Tab from the first focusable to the last", () => {
    // Arrange
    render(
      <div onKeyDown={containTabKeyDown}>
        <button type="button">First</button>
        <a href="/middle">Middle</a>
        <button type="button">Last</button>
      </div>,
    )
    const first = screen.getByRole("button", { name: "First" })
    const last = screen.getByRole("button", { name: "Last" })
    first.focus()

    // Act
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true })

    // Assert
    expect(document.activeElement).toBe(last)
  })

  it("does not prevent default on Tab for middle focusables", () => {
    // Arrange
    render(
      <div onKeyDown={containTabKeyDown}>
        <button type="button">First</button>
        <a href="/middle">Middle</a>
        <button type="button">Last</button>
      </div>,
    )
    const middle = screen.getByRole("link", { name: "Middle" })
    middle.focus()

    // Act
    const wasNotPrevented = fireEvent.keyDown(middle, { key: "Tab" })

    // Assert
    expect(wasNotPrevented).toBe(true)
  })

  it("ignores Tab when modifier keys are held", () => {
    // Arrange
    render(
      <div onKeyDown={containTabKeyDown}>
        <button type="button">First</button>
        <button type="button">Last</button>
      </div>,
    )
    const last = screen.getByRole("button", { name: "Last" })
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

  it("skips disabled, hidden, inert, and tabindex=-1 elements when wrapping", () => {
    // Arrange
    render(
      <div onKeyDown={containTabKeyDown}>
        <button type="button" disabled>
          Disabled start
        </button>
        <button type="button" tabIndex={-1}>
          Negative tabindex
        </button>
        <button type="button">First visible</button>
        <button type="button">Last visible</button>
        <input type="hidden" value="secret" />
        <button type="button" hidden>
          Hidden attr
        </button>
        <div style={{ display: "none" }}>
          <button type="button">Display none ancestor</button>
        </div>
        <button type="button" style={{ visibility: "hidden" }}>
          Visibility hidden
        </button>
        <div ref={(el) => el?.setAttribute("inert", "")}>
          <button type="button">Inert ancestor</button>
        </div>
      </div>,
    )
    const firstVisible = screen.getByRole("button", { name: "First visible" })
    const lastVisible = screen.getByRole("button", { name: "Last visible" })
    lastVisible.focus()

    // Act
    fireEvent.keyDown(lastVisible, { key: "Tab" })

    // Assert
    expect(document.activeElement).toBe(firstVisible)
  })

  it("does not intercept Tab outside the panel", () => {
    // Arrange
    render(
      <div>
        <button type="button">Trigger</button>
        <div onKeyDown={containTabKeyDown}>
          <button type="button">Inside</button>
        </div>
      </div>,
    )
    const trigger = screen.getByRole("button", { name: "Trigger" })
    trigger.focus()

    // Act
    const wasNotPrevented = fireEvent.keyDown(trigger, { key: "Tab" })

    // Assert
    expect(wasNotPrevented).toBe(true)
    expect(document.activeElement).toBe(trigger)
  })
})

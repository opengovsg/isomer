import { render, waitFor } from "@testing-library/react"
import Frame from "react-frame-component"
import { describe, expect, it } from "vitest"

import { PreviewLink } from "../PreviewLink"

// Renders a link and a far-down section in an iframe, as Studio's previews do.
const renderInFrame = async (href: string) => {
  const { container } = render(
    <Frame style={{ width: "600px", height: "300px" }}>
      <PreviewLink href={href}>Go</PreviewLink>
      <div style={{ height: "2000px" }} />
      <h2 id="how">How to apply</h2>
      <div style={{ height: "2000px" }} />
    </Frame>,
  )
  const frame = container.querySelector("iframe")
  return waitFor(() => {
    const win = frame?.contentWindow
    const link = win?.document.querySelector("a")
    if (!win || !link) throw new Error("The preview has not rendered")
    return { win, link }
  })
}

const click = (link: HTMLAnchorElement) => {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true })
  link.dispatchEvent(event)
  return event
}

describe("PreviewLink", () => {
  it("scrolls the preview to a section of the same page", async () => {
    // Arrange
    const { win, link } = await renderInFrame("#how")

    // Act
    const event = click(link)

    // Assert
    expect(win.scrollY).toBeGreaterThan(1500)
    expect(event.defaultPrevented).toBe(true)
  })

  it.each(["/contact-us", "https://www.example.com", "#missing"])(
    "does nothing for %s",
    async (href) => {
      // Arrange
      const { win, link } = await renderInFrame(href)

      // Act
      const event = click(link)

      // Assert
      expect(win.scrollY).toBe(0)
      expect(event.defaultPrevented).toBe(true)
    },
  )
})

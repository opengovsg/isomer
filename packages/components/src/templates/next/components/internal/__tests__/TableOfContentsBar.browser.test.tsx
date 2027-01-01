import { fireEvent, render, waitFor } from "@testing-library/react"
import { createPortal } from "react-dom"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { TableOfContentsBar } from "../TableOfContents"

const ITEMS = [
  { content: "Who can apply", anchorLink: "#who" },
  { content: "How to apply", anchorLink: "#how" },
]

// Studio renders its previews from the parent page into an iframe, so the bar
// has to work on the iframe's page rather than the page the code runs in.
describe("TableOfContentsBar inside an iframe", () => {
  let iframe: HTMLIFrameElement
  let frameDocument: Document

  beforeEach(() => {
    iframe = document.createElement("iframe")
    iframe.style.width = "1000px"
    iframe.style.height = "400px"
    document.body.appendChild(iframe)
    if (!iframe.contentDocument) throw new Error("The iframe has no document")
    frameDocument = iframe.contentDocument
  })

  afterEach(() => {
    iframe.remove()
  })

  const renderInFrame = () =>
    render(
      createPortal(
        <>
          <TableOfContentsBar items={ITEMS} />
          <h2 id="who" style={{ marginTop: 600 }}>
            Who can apply
          </h2>
          <h2 id="how" style={{ marginTop: 900, marginBottom: 900 }}>
            How to apply
          </h2>
        </>,
        frameDocument.body,
      ),
    )

  const getLink = () => {
    const link = frameDocument.querySelector('a[href="#how"]')
    if (!link) throw new Error("The section link is missing")
    return link
  }

  it("goes to the section instead of following the link", () => {
    // Arrange
    renderInFrame()

    // Act: fireEvent returns false when the link's default was prevented
    const isLinkFollowed = fireEvent.click(getLink())

    // Assert
    expect(isLinkFollowed).toBe(false)
    expect(frameDocument.activeElement?.id).toBe("how")
  })

  it("marks the current section as the iframe scrolls", async () => {
    // Arrange
    renderInFrame()
    expect(getLink().getAttribute("aria-current")).toBeNull()

    // Act
    frameDocument.getElementById("how")?.scrollIntoView()

    // Assert
    await waitFor(() =>
      expect(getLink().getAttribute("aria-current")).toBe("location"),
    )
  })

  it("closes the open menu when the iframe scrolls", async () => {
    // Arrange: under 640px the bar is always the menu
    iframe.style.width = "400px"
    renderInFrame()
    await waitFor(() =>
      expect(frameDocument.querySelector("details")).not.toBeNull(),
    )
    const details = frameDocument.querySelector("details")
    const summary = frameDocument.querySelector("summary")
    if (!details || !summary) throw new Error("The menu is missing")
    fireEvent.click(summary)
    await waitFor(() => expect(details.open).toBe(true))
    // Let React attach the scroll listener for the open menu
    await waitFor(() => expect(details.className).toContain("border-b"))

    // Act
    iframe.contentWindow?.scrollTo(0, 300)

    // Assert
    await waitFor(() => expect(details.open).toBe(false))
  })

  it("sets the scroll spacing on the iframe's page only", () => {
    // Arrange / Act
    renderInFrame()

    // Assert
    expect(frameDocument.documentElement.style.scrollPaddingTop).not.toBe("")
    expect(document.documentElement.style.scrollPaddingTop).toBe("")
  })
})

import { act, render, waitFor } from "@testing-library/react"
import { createPortal } from "react-dom"
import { afterEach, describe, expect, it } from "vitest"

import { ImageContainer } from "./ImageContainer"

// Studio's page preview renders the page into an iframe with React portals
// (react-frame-component), so the hero's code runs in Studio's window while
// its elements live in the iframe's document.
const mountIframe = () => {
  const iframe = document.createElement("iframe")
  iframe.style.width = "400px"
  iframe.style.height = "300px"
  document.body.appendChild(iframe)
  const iframeDocument = iframe.contentDocument!
  // Stand-in for the site CSS: a 1000px-tall hero image, and the button's
  // positioning classes.
  const style = iframeDocument.createElement("style")
  style.textContent =
    "body{margin:0} img{display:block;height:1000px} .fixed{position:fixed} .absolute{position:absolute}"
  iframeDocument.head.appendChild(style)
  return iframe
}

const getScrollButtonContainer = (iframe: HTMLIFrameElement) =>
  iframe.contentDocument!.evaluate(
    "//span[text()='Scroll for more']/../..",
    iframe.contentDocument!,
    null,
    XPathResult.FIRST_ORDERED_NODE_TYPE,
  ).singleNodeValue as HTMLElement | null

describe("HeroLargeImage scroll for more button", () => {
  afterEach(() => {
    document.querySelectorAll("iframe").forEach((el) => el.remove())
  })

  it("stops following the view once the hero image is scrolled past, inside an iframe preview", async () => {
    // Arrange
    const iframe = mountIframe()
    const iframeDocument = iframe.contentDocument!

    const view = render(
      createPortal(
        <div>
          <ImageContainer
            imageSrc="/hero.png"
            imageAlt="Hero"
            assetsBaseUrl="https://example.com"
          />
          <div style={{ height: "2000px" }} />
        </div>,
        iframeDocument.body,
      ),
    )

    // The image runs past the bottom of the 300px preview, so the button
    // starts out following the view, as it does on a live page.
    await waitFor(() =>
      expect(getScrollButtonContainer(iframe)?.className).toContain("fixed"),
    )

    // Act: scroll the preview until the image ends 100px from the top.
    act(() => {
      iframe.contentWindow!.scrollTo(0, 900)
      iframe.contentWindow!.dispatchEvent(new Event("scroll"))
    })

    // Assert: the button now sits at the bottom of the image, not over the
    // blocks below it.
    await waitFor(() => {
      const className = getScrollButtonContainer(iframe)?.className ?? ""
      expect(className).toContain("absolute")
      expect(className).not.toContain("fixed")
    })

    // Unmount before afterEach removes the iframe the portal renders into.
    view.unmount()
  })
})

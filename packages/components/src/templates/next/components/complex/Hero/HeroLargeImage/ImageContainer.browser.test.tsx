import { act, cleanup, render, waitFor } from "@testing-library/react"
import { createPortal } from "react-dom"
import { afterEach, describe, expect, it } from "vitest"

import { ImageContainer } from "./ImageContainer"

const SITE_CSS_STAND_IN =
  "body{margin:0} img{display:block;height:1000px} .fixed{position:fixed} .absolute{position:absolute}"

const mountIframe = () => {
  const iframe = document.createElement("iframe")
  iframe.style.width = "400px"
  iframe.style.height = "300px"
  document.body.appendChild(iframe)
  const iframeDocument = iframe.contentDocument!
  const style = iframeDocument.createElement("style")
  style.textContent = SITE_CSS_STAND_IN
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
    cleanup()
    document.querySelectorAll("iframe").forEach((el) => el.remove())
  })

  it("stops following the view once the hero image is scrolled past, inside an iframe preview", async () => {
    // Arrange
    const iframe = mountIframe()
    const iframeDocument = iframe.contentDocument!

    render(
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
  })
})

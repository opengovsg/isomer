import { render } from "@testing-library/react"
import { describe, expect, it, onTestFinished } from "vitest"
import { userEvent } from "vitest/browser"

import { LinkButton } from "../LinkButton"
import { Link } from "./Link"

const NestedLinkText = () => <span>Nested link text</span>

describe("Link", () => {
  it.each([
    ["plain text", "Access the full list"],
    ["URL-like text", "https://www.example.com"],
    ["email text", "mailto:test@example.com"],
  ])("uses visible %s as its accessible name", (_, text) => {
    // Arrange
    const { getByRole } = render(<Link href="/destination">{text}</Link>)

    // Act
    const link = getByRole("link", { name: text })

    // Assert
    expect(link.getAttribute("aria-label")).toBeNull()
    expect(link.querySelector(".sr-only")).toBeNull()
  })

  it("appends new-tab context to an external link's accessible name", () => {
    // Arrange
    const { getByRole } = render(
      <Link href="https://www.example.com" isExternal>
        Access the full list
      </Link>,
    )

    // Act
    const link = getByRole("link", {
      name: "Access the full list (opens in new tab)",
    })

    // Assert
    expect(link.getAttribute("aria-label")).toBeNull()
    expect(link.getAttribute("target")).toBe("_blank")
    expect(link.getAttribute("rel")).toBe("noopener nofollow")
    expect(link.querySelector(".sr-only")?.textContent).toBe(
      " (opens in new tab)",
    )
  })

  it("hides the decorative external icon from the accessible name", () => {
    // Arrange
    const { getByRole } = render(
      <Link href="https://www.scamshield.gov.sg" isExternal showExternalIcon>
        ScamShield
      </Link>,
    )

    // Act
    const link = getByRole("link", {
      name: "ScamShield (opens in new tab)",
    })
    const externalIcon = link.querySelector('[aria-hidden="true"]')

    // Assert
    expect(externalIcon).not.toBeNull()
  })

  it("renders the external icon as an SVG so it does not depend on font fallback", () => {
    // Arrange
    const { getByRole } = render(
      <Link href="https://www.scamshield.gov.sg" isExternal showExternalIcon>
        ScamShield
      </Link>,
    )

    // Act
    const link = getByRole("link", {
      name: "ScamShield (opens in new tab)",
    })
    const externalIcon = link.querySelector('[aria-hidden="true"]')

    // Assert
    expect(externalIcon?.tagName.toLowerCase()).toBe("svg")
    expect(link.textContent).not.toContain("↗")
  })

  it("does not make a scrolling container show a horizontal scrollbar when the external icon ends the line", () => {
    // Arrange: a container that scrolls sideways and is exactly as wide as the
    // link, like the article column when the icon falls at the end of a line
    const { getByTestId } = render(
      <div
        data-testid="scroll-container"
        className="inline-block w-max overflow-x-auto whitespace-nowrap"
      >
        <Link href="https://www.example.com" isExternal showExternalIcon>
          Open Innovation Platform
        </Link>
      </div>,
    )

    // Act
    const container = getByTestId("scroll-container")

    // Assert: the icon is there, so the no-scrollbar check below means something
    expect(container.querySelector("a svg[aria-hidden='true']")).not.toBeNull()
    expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth)
  })

  it("includes text rendered by a nested component in the accessible name", () => {
    // Arrange
    const { getByRole } = render(
      <Link href="https://www.example.com" isExternal>
        <NestedLinkText />
      </Link>,
    )

    // Act
    const link = getByRole("link", {
      name: "Nested link text (opens in new tab)",
    })

    // Assert
    expect(link.getAttribute("aria-label")).toBeNull()
  })

  it("appends new-tab context to an explicit icon-only accessible name", () => {
    // Arrange
    const { getByRole } = render(
      <Link
        href="https://www.example.com"
        isExternal
        label="Example social media page"
      >
        <span aria-hidden="true">↗</span>
      </Link>,
    )

    // Act
    const link = getByRole("link", {
      name: "Example social media page (opens in new tab)",
    })

    // Assert
    expect(link.getAttribute("aria-label")).toBe(
      "Example social media page (opens in new tab)",
    )
    expect(link.querySelector(".sr-only")).toBeNull()
  })

  it("preserves an explicit accessible name for an internal icon-only link", () => {
    // Arrange
    const { getByRole } = render(
      <Link href="/profile" label="View profile">
        <span aria-hidden="true">→</span>
      </Link>,
    )

    // Act
    const link = getByRole("link", { name: "View profile" })

    // Assert
    expect(link.getAttribute("aria-label")).toBe("View profile")
  })

  it("provides new-tab context through LinkButton", () => {
    // Arrange
    const { getByRole } = render(
      <LinkButton href="https://www.example.com">View service</LinkButton>,
    )

    // Act
    const link = getByRole("link", {
      name: "View service (opens in new tab)",
    })

    // Assert
    expect(link.getAttribute("aria-label")).toBeNull()
    expect(link.getAttribute("target")).toBe("_blank")
  })
  it("leaves the new-tab context out of copied text", async () => {
    // Arrange
    const { container } = render(
      <p>
        See{" "}
        <Link href="https://www.example.com" isExternal>
          example site
        </Link>{" "}
        now.
      </p>,
    )
    const range = document.createRange()
    range.selectNodeContents(container)
    getSelection()?.removeAllRanges()
    getSelection()?.addRange(range)
    const target = document.createElement("div")
    target.contentEditable = "true"
    document.body.append(target)
    onTestFinished(() => target.remove())
    let clipboard = { html: "", plain: "" }
    target.addEventListener("paste", (event) => {
      event.preventDefault()
      clipboard = {
        html: event.clipboardData?.getData("text/html") ?? "",
        plain: event.clipboardData?.getData("text/plain") ?? "",
      }
    })

    // Act
    await userEvent.copy()
    target.focus()
    await userEvent.paste()

    // Assert
    expect(clipboard.plain).toBe("See example site now.")
    expect(clipboard.html).toContain("example site")
    expect(clipboard.html).not.toContain("opens in new tab")
  })
})

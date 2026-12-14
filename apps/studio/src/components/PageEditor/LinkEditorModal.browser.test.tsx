import { ThemeProvider } from "@opengovsg/design-system-react"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"
import {
  LINK_TYPES,
  LINK_TYPES_MAPPING,
} from "~/features/editing-experience/components/LinkEditor/constants"
import { theme } from "~/theme"

import { LinkEditorModal } from "./LinkEditorModal"

// An empty query means no site, so only External and Email are offered
vi.mock("next/router", () => ({
  useRouter: () => ({ isReady: true, query: {} }),
}))

// env.mjs reads `process` at module scope, which doesn't exist in the browser
vi.mock("~/env.mjs", () => ({ env: {} }))

const EXTERNAL_PLACEHOLDER = "www.isomer.gov.sg"
const EMAIL_PLACEHOLDER = "test@example.com"
const INVALID_URL_ERROR = "Link destination is not a valid URL."

const renderModal = (linkHref = "https://foo.com") =>
  render(
    <ThemeProvider theme={theme}>
      <LinkEditorModal
        isOpen
        onClose={vi.fn()}
        onSave={vi.fn()}
        linkText="Foo"
        linkHref={linkHref}
        linkTypes={LINK_TYPES_MAPPING}
      />
    </ThemeProvider>,
  )

/** Chakra useRadio overlays the input; click the wrapping label, not the input. */
const clickLinkTypeRadio = async (value: string) => {
  const label = screen
    .getAllByRole("radio")
    .find((el) => el.getAttribute("value") === value)
    ?.closest("label")
  if (!label) {
    throw new Error(`Link type radio not found: ${value}`)
  }
  await userEvent.click(label)
}

describe("LinkEditorModal", () => {
  it("disables save without an error when switching to an empty link type", async () => {
    // Arrange
    renderModal()
    const saveButton = screen.getByRole("button", { name: "Save link" })
    expect(saveButton).toBeEnabled()

    // Act
    await clickLinkTypeRadio(LINK_TYPES.Email)

    // Assert
    await vi.waitFor(() => expect(saveButton).toBeDisabled())
    expect(screen.getByPlaceholderText(EMAIL_PLACEHOLDER)).not.toHaveAttribute(
      "aria-invalid",
    )

    // Act
    await clickLinkTypeRadio(LINK_TYPES.External)

    // Assert
    await vi.waitFor(() => expect(saveButton).toBeEnabled())
    expect(screen.getByPlaceholderText(EXTERNAL_PLACEHOLDER)).toHaveValue(
      "foo.com",
    )
  })

  it("clears a stale destination error when switching link type", async () => {
    // Arrange — empty the external field so it shows an error
    renderModal()
    const externalInput = screen.getByPlaceholderText(EXTERNAL_PLACEHOLDER)
    await userEvent.clear(externalInput)
    await vi.waitFor(() =>
      expect(externalInput).toHaveAttribute("aria-invalid", "true"),
    )

    // Act
    await clickLinkTypeRadio(LINK_TYPES.Email)

    // Assert
    await vi.waitFor(() =>
      expect(
        screen.getByPlaceholderText(EMAIL_PLACEHOLDER),
      ).not.toHaveAttribute("aria-invalid"),
    )
    expect(screen.getByRole("button", { name: "Save link" })).toBeDisabled()
  })

  it("shows an error for a destination with a space in its host", async () => {
    // Arrange
    renderModal()
    const externalInput = screen.getByPlaceholderText(EXTERNAL_PLACEHOLDER)

    // Act
    await userEvent.clear(externalInput)
    await userEvent.type(externalInput, "exa mple.com")

    // Assert
    await vi.waitFor(() =>
      expect(screen.getByText(INVALID_URL_ERROR)).toBeVisible(),
    )
    expect(screen.getByRole("button", { name: "Save link" })).toBeDisabled()
  })

  it("re-validates a malformed destination when switching back to it", async () => {
    // Arrange
    renderModal()
    const externalInput = screen.getByPlaceholderText(EXTERNAL_PLACEHOLDER)
    await userEvent.clear(externalInput)
    await userEvent.type(externalInput, "exa mple.com")

    // Act
    await clickLinkTypeRadio(LINK_TYPES.Email)
    await clickLinkTypeRadio(LINK_TYPES.External)

    // Assert
    await vi.waitFor(() =>
      expect(screen.getByText(INVALID_URL_ERROR)).toBeVisible(),
    )
    expect(screen.getByPlaceholderText(EXTERNAL_PLACEHOLDER)).toHaveAttribute(
      "aria-invalid",
      "true",
    )
  })

  it("shows why save is disabled when reopening a malformed link", async () => {
    // Act
    renderModal("https://exa mple.com")

    // Assert
    await vi.waitFor(() =>
      expect(screen.getByText(INVALID_URL_ERROR)).toBeVisible(),
    )
    expect(screen.getByRole("button", { name: "Save link" })).toBeDisabled()
  })
})

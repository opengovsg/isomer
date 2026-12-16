import type { JsonFormsRendererRegistryEntry } from "@jsonforms/core"
import { JsonForms } from "@jsonforms/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import {
  getComponentSchema,
  INFOCARDS_CAROUSEL_MAX_CARDS,
  INFOCARDS_DISPLAY,
  INFOCARDS_LAYOUT_FORMAT,
} from "@opengovsg/isomer-components"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { theme } from "~/theme"
import { ajv } from "~/utils/ajv"

import JsonFormsInfoCardsLayout, {
  jsonFormsInfoCardsLayoutTester,
} from "../JsonFormsInfoCardsLayout"

const renderers: JsonFormsRendererRegistryEntry[] = [
  {
    tester: jsonFormsInfoCardsLayoutTester,
    renderer: JsonFormsInfoCardsLayout,
  },
]

const schema = {
  type: "object",
  format: INFOCARDS_LAYOUT_FORMAT,
  properties: {
    display: { type: "string" },
  },
}

const uischema = {
  type: "VerticalLayout",
  elements: [{ type: "Control", scope: "#/properties/display" }],
}

const cards = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ title: `Card ${index + 1}` }))

const renderLayout = (cardCount: number) => {
  const changes: { display?: string }[] = []
  render(
    <ThemeProvider theme={theme}>
      <JsonForms
        schema={schema}
        uischema={uischema}
        data={{ display: INFOCARDS_DISPLAY.wrap, cards: cards(cardCount) }}
        renderers={renderers}
        ajv={ajv}
        onChange={({ data }) => {
          const display = (data as { display?: unknown } | null)?.display
          changes.push({
            display: typeof display === "string" ? display : undefined,
          })
        }}
      />
    </ThemeProvider>,
  )
  return changes
}

describe("JsonFormsInfoCardsLayout", () => {
  it("keeps wrap selected and warns when carousel would exceed the card limit", async () => {
    // Arrange
    const changes = renderLayout(INFOCARDS_CAROUSEL_MAX_CARDS + 1)

    // Act
    const carouselRadio = screen.getByRole("radio", {
      name: /Show as a carousel/i,
    })
    await userEvent.click(carouselRadio.closest("label") ?? carouselRadio)

    // Assert
    expect(
      screen.getByText("Too many cards for a carousel"),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("radio", {
        name: /Wrap to the next line/i,
        hidden: true,
      }),
    ).toBeChecked()
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(
      changes.some((data) => data.display === INFOCARDS_DISPLAY.carousel),
    ).toBe(false)
  })

  it("selects carousel when the card count is within the limit", async () => {
    // Arrange
    const changes = renderLayout(INFOCARDS_CAROUSEL_MAX_CARDS)

    // Act
    const carouselRadio = screen.getByRole("radio", {
      name: /Show as a carousel/i,
    })
    await userEvent.click(carouselRadio.closest("label") ?? carouselRadio)

    // Assert
    expect(screen.queryByText("Too many cards for a carousel")).toBeNull()
    expect(
      screen.getByRole("radio", { name: /Show as a carousel/i }),
    ).toBeChecked()
    await expect
      .poll(() =>
        changes.some((data) => data.display === INFOCARDS_DISPLAY.carousel),
      )
      .toBe(true)
  })

  it("only matches homepage InfoCards schema, not non-homepage layouts", () => {
    // Arrange
    const verticalLayout = { type: "VerticalLayout", elements: [] }
    const homepageSchema = getComponentSchema({
      component: "infocards",
      layout: "homepage",
    }) as { allOf?: Record<string, unknown>[] }
    const contentSchema = getComponentSchema({
      component: "infocards",
      layout: "content",
    }) as { allOf?: Record<string, unknown>[] }

    // Act
    const homepageMatches = (homepageSchema.allOf ?? []).some(
      (subschema) =>
        jsonFormsInfoCardsLayoutTester(verticalLayout, subschema, {
          rootSchema: homepageSchema,
          config: {},
        }) !== -1,
    )
    const contentMatches = (contentSchema.allOf ?? []).some(
      (subschema) =>
        jsonFormsInfoCardsLayoutTester(verticalLayout, subschema, {
          rootSchema: contentSchema,
          config: {},
        }) !== -1,
    )

    // Assert
    expect(homepageMatches).toBe(true)
    expect(contentMatches).toBe(false)
  })
})

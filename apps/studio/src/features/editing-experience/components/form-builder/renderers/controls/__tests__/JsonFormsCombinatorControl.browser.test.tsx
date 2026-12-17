import type {
  JsonFormsRendererRegistryEntry,
  JsonSchema,
} from "@jsonforms/core"
import { JsonForms } from "@jsonforms/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import {
  InfoCardsDefaultSchema,
  TAG_CATEGORY_ITEM_FORMAT,
  TAG_CATEGORY_TYPE,
} from "@opengovsg/isomer-components"
import { Type } from "@sinclair/typebox"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { theme } from "~/theme"
import { ajv } from "~/utils/ajv"

import jsonFormsVerticalLayoutRenderer, {
  jsonFormsVerticalLayoutTester,
} from "../../layouts/JsonFormsVerticalLayout"
import {
  JsonFormsOneOfControl,
  jsonFormsOneOfControlTester,
} from "../JsonFormsCombinatorControl"
import JsonFormsConstControl, {
  jsonFormsConstControlTester,
} from "../JsonFormsConstControl"
import JsonFormsObjectControl, {
  jsonFormsObjectControlTester,
} from "../JsonFormsObjectControl"
import JsonFormsTextControl, {
  jsonFormsTextControlTester,
} from "../JsonFormsTextControl"

const renderers: JsonFormsRendererRegistryEntry[] = [
  { tester: jsonFormsOneOfControlTester, renderer: JsonFormsOneOfControl },
  { tester: jsonFormsObjectControlTester, renderer: JsonFormsObjectControl },
  { tester: jsonFormsTextControlTester, renderer: JsonFormsTextControl },
  { tester: jsonFormsConstControlTester, renderer: JsonFormsConstControl },
  {
    tester: jsonFormsVerticalLayoutTester,
    renderer: jsonFormsVerticalLayoutRenderer,
  },
]

const textBranch = Type.Object(
  { label: Type.String({ title: "Filter name" }) },
  { title: "Text filter" },
)
const dateBranch = Type.Object(
  {
    label: Type.String({ title: "Filter name" }),
    type: Type.Literal("date"),
  },
  { title: "Date filter" },
)

const unlockedSchema = Type.Unsafe({
  oneOf: [textBranch, dateBranch],
})
const lockedSchema = Type.Unsafe({
  oneOf: [textBranch, dateBranch],
  format: TAG_CATEGORY_ITEM_FORMAT,
})

// Distinct extra fields so we can tell which oneOf branch is mounted.
const textBranchWithOptions = Type.Object(
  {
    label: Type.String({ title: "Filter name" }),
    type: Type.Optional(Type.Literal(TAG_CATEGORY_TYPE.Text)),
    options: Type.String({ title: "Text filter options" }),
  },
  { title: "Text filter" },
)
const dateBranchWithStatusLabels = Type.Object(
  {
    label: Type.String({ title: "Filter name" }),
    type: Type.Literal(TAG_CATEGORY_TYPE.Date),
    statusLabels: Type.String({ title: "Date filter custom labels" }),
  },
  { title: "Date filter" },
)
const lockedDiscriminatedSchema = Type.Unsafe({
  oneOf: [textBranchWithOptions, dateBranchWithStatusLabels],
  format: TAG_CATEGORY_ITEM_FORMAT,
})

const renderForm = (
  schema: JsonSchema,
  data: unknown,
  onChange?: (state: { data: unknown }) => void,
) =>
  render(
    <ThemeProvider theme={theme}>
      <JsonForms
        schema={schema}
        data={data}
        renderers={renderers}
        ajv={ajv}
        onChange={onChange}
      />
    </ThemeProvider>,
  )

describe("JsonFormsCombinatorControl", () => {
  it("shows a Variant picker for a normal oneOf", () => {
    // Arrange / Act
    renderForm(unlockedSchema, { label: "Events" })

    // Assert
    expect(document.body.textContent).toContain("Variant")
    expect(document.body.textContent).toContain("Filter name")
  })

  it("skips the Variant picker when format is tag-category-item", () => {
    // Arrange / Act
    renderForm(lockedSchema, { label: "Events" })

    // Assert
    expect(document.body.textContent).not.toContain("Variant")
    expect(document.body.textContent).toContain("Filter name")
  })

  it("keeps a date filter on the date branch when filter name is cleared", () => {
    // Arrange
    renderForm(lockedDiscriminatedSchema, {
      label: "Events",
      type: TAG_CATEGORY_TYPE.Date,
      statusLabels: "Event ended",
    })
    expect(document.body.textContent).toContain("Date filter custom labels")
    expect(document.body.textContent).not.toContain("Text filter options")

    // Act
    fireEvent.change(screen.getByPlaceholderText("Filter name"), {
      target: { value: "" },
    })

    // Assert
    expect(document.body.textContent).toContain("Date filter custom labels")
    expect(document.body.textContent).not.toContain("Text filter options")
  })

  describe("infocards variant toggles", () => {
    const infocardsVariantSchema = (
      InfoCardsDefaultSchema.allOf as JsonSchema[]
    ).find((subschema) => "oneOf" in subschema)
    if (!infocardsVariantSchema) {
      throw new Error("Expected oneOf branch in InfoCardsDefaultSchema")
    }

    const imageCard = {
      title: "Card 1",
      description: "Desc 1",
      url: "/a",
      imageUrl: "/uploads/photo.png",
      imageAlt: "Office building",
      imageFit: "cover",
    }

    const renderInfocards = (data: unknown) => {
      const changes: unknown[] = []
      renderForm(infocardsVariantSchema, data, ({ data: next }) => {
        changes.push(next)
      })
      return changes
    }

    it("preserves cards and image fields across a no-image round trip", async () => {
      // Arrange
      const cards = [imageCard]
      const changes = renderInfocards({
        variant: "cardsWithImages",
        cards,
      })

      // Act
      await userEvent.click(screen.getByText("Cards without images"))
      await userEvent.click(screen.getByText("Cards with images"))

      // Assert
      await expect
        .poll(() => changes)
        .toContainEqual(
          expect.objectContaining({ variant: "cardsWithoutImages", cards }),
        )
      await expect
        .poll(() => changes.at(-1))
        .toMatchObject({ variant: "cardsWithImages", cards })
    })

    it("preserves cards, images, and description across a full-image round trip", async () => {
      // Arrange
      const cards = [imageCard]
      const changes = renderInfocards({
        variant: "cardsWithImages",
        cards,
      })

      // Act
      await userEvent.click(screen.getByText("Cards with full images"))
      await userEvent.click(screen.getByText("Cards with images"))

      // Assert
      await expect
        .poll(() => changes)
        .toContainEqual(
          expect.objectContaining({
            variant: "cardsWithFullImages",
            cards,
          }),
        )
      await expect
        .poll(() => changes.at(-1))
        .toMatchObject({ variant: "cardsWithImages", cards })
    })

    it("leaves a block with no cards unset", async () => {
      // Arrange
      const changes = renderInfocards({ variant: "cardsWithImages" })

      // Act
      await userEvent.click(screen.getByText("Cards without images"))
      await userEvent.click(screen.getByText("Cards with full images"))

      // Assert
      await expect
        .poll(() => changes.at(-1))
        .toEqual({
          variant: "cardsWithFullImages",
        })
    })
  })
})

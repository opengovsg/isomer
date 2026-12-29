import type {
  JsonFormsRendererRegistryEntry,
  JsonSchema,
  JsonSchema7,
} from "@jsonforms/core"
import { JsonForms } from "@jsonforms/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import {
  getComponentSchema,
  TIMELINE_ENTRY_LAYOUT_FORMAT,
} from "@opengovsg/isomer-components"
import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { theme } from "~/theme"
import { ajv } from "~/utils/ajv"

import JsonFormsTextAreaControl, {
  jsonFormsTextAreaControlTester,
} from "../../controls/JsonFormsTextAreaControl"
import JsonFormsTextControl, {
  jsonFormsTextControlTester,
} from "../../controls/JsonFormsTextControl"
import JsonFormsTimelineEntryLayout, {
  jsonFormsTimelineEntryLayoutTester,
} from "../JsonFormsTimelineEntryLayout"

const renderers: JsonFormsRendererRegistryEntry[] = [
  {
    tester: jsonFormsTimelineEntryLayoutTester,
    renderer: JsonFormsTimelineEntryLayout,
  },
  {
    tester: jsonFormsTextAreaControlTester,
    renderer: JsonFormsTextAreaControl,
  },
  { tester: jsonFormsTextControlTester, renderer: JsonFormsTextControl },
]

const schema = {
  type: "object",
  format: TIMELINE_ENTRY_LAYOUT_FORMAT,
  properties: {
    date: { type: "string", title: "Date" },
    imageSrc: { type: "string", title: "Image" },
    imageAlt: { type: "string", title: "Alternate text" },
    imageCaption: { type: "string", title: "Caption", format: "textarea" },
  },
  required: ["date"],
  if: {
    properties: { imageSrc: { type: "string", minLength: 1 } },
    required: ["imageSrc"],
  },
  then: { required: ["imageAlt"] },
} as JsonSchema

const Form = ({
  data,
  onChange,
}: {
  data: unknown
  onChange?: (data: unknown) => void
}) => (
  <ThemeProvider theme={theme}>
    <JsonForms
      schema={schema}
      data={data}
      renderers={renderers}
      ajv={ajv}
      onChange={({ data }) => onChange?.(data)}
    />
  </ThemeProvider>
)

describe("JsonFormsTimelineEntryLayout", () => {
  it("hides alt text and caption when the entry has no image", async () => {
    // Arrange / Act
    render(<Form data={{ date: "1984" }} />)

    // Assert
    expect(await screen.findByLabelText(/Date/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Alternate text/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Caption/)).not.toBeInTheDocument()
  })

  it("shows alt text as required and caption as optional when the entry has an image", async () => {
    // Arrange / Act
    render(<Form data={{ date: "1984", imageSrc: "/a.png" }} />)

    // Assert
    expect(await screen.findByLabelText(/Alternate text/)).toBeRequired()
    expect(screen.getByLabelText(/Caption/)).not.toBeRequired()
  })

  it("hides and clears alt text and caption when the image is removed", async () => {
    // Arrange
    const onChange = vi.fn()
    const { rerender } = render(
      <Form
        data={{
          date: "1984",
          imageSrc: "/a.png",
          imageAlt: "Staff outside the first office",
          imageCaption: "Image source: archives",
        }}
        onChange={onChange}
      />,
    )
    await screen.findByLabelText(/Alternate text/)

    // Act
    rerender(
      <Form
        data={{
          date: "1984",
          imageAlt: "Staff outside the first office",
          imageCaption: "Image source: archives",
        }}
        onChange={onChange}
      />,
    )

    // Assert
    await waitFor(() =>
      expect(screen.queryByLabelText(/Alternate text/)).not.toBeInTheDocument(),
    )
    expect(screen.queryByLabelText(/Caption/)).not.toBeInTheDocument()
    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith({ date: "1984" }),
    )
  })

  it("matches the entry schema of the Timeline block", () => {
    // Arrange
    const verticalLayout = { type: "VerticalLayout", elements: [] }
    const timelineSchema = getComponentSchema({
      component: "timeline",
    }) as unknown as JsonSchema7
    const entrySchema = timelineSchema.properties?.entries?.items as JsonSchema7

    // Act
    const rank = jsonFormsTimelineEntryLayoutTester(
      verticalLayout,
      entrySchema,
      { rootSchema: timelineSchema, config: {} },
    )

    // Assert
    expect(rank).not.toBe(-1)
  })
})

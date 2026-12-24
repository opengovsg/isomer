import type {
  JsonFormsRendererRegistryEntry,
  JsonSchema,
} from "@jsonforms/core"
import { JsonForms } from "@jsonforms/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { theme } from "~/theme"
import { ajv } from "~/utils/ajv"

import jsonFormsVerticalLayoutRenderer, {
  jsonFormsVerticalLayoutTester,
} from "../../layouts/JsonFormsVerticalLayout"
import JsonFormsShowWhenSetControl, {
  jsonFormsShowWhenSetControlTester,
} from "../JsonFormsShowWhenSetControl"
import JsonFormsTextAreaControl, {
  jsonFormsTextAreaControlTester,
} from "../JsonFormsTextAreaControl"
import JsonFormsTextControl, {
  jsonFormsTextControlTester,
} from "../JsonFormsTextControl"

const renderers: JsonFormsRendererRegistryEntry[] = [
  {
    tester: jsonFormsShowWhenSetControlTester,
    renderer: JsonFormsShowWhenSetControl,
  },
  {
    tester: jsonFormsTextAreaControlTester,
    renderer: JsonFormsTextAreaControl,
  },
  { tester: jsonFormsTextControlTester, renderer: JsonFormsTextControl },
  {
    tester: jsonFormsVerticalLayoutTester,
    renderer: jsonFormsVerticalLayoutRenderer,
  },
]

// The shape of a Timeline entry: alt text and caption depend on the image,
// and alt text is required once there is one.
const schema = {
  type: "object",
  properties: {
    date: { type: "string", title: "Date" },
    imageSrc: { type: "string", title: "Image" },
    imageAlt: {
      type: "string",
      title: "Alternate text",
      showWhenSet: "imageSrc",
    },
    imageCaption: {
      type: "string",
      title: "Caption",
      format: "textarea",
      showWhenSet: "imageSrc",
    },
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

describe("JsonFormsShowWhenSetControl", () => {
  it("hides the dependent fields when the sibling has no value", async () => {
    // Arrange / Act
    render(<Form data={{ date: "1984" }} />)

    // Assert
    expect(await screen.findByLabelText(/Date/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Alternate text/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Caption/)).not.toBeInTheDocument()
  })

  it("shows the dependent fields when the sibling has a value", async () => {
    // Arrange / Act
    render(<Form data={{ date: "1984", imageSrc: "/a.png" }} />)

    // Assert
    expect(await screen.findByLabelText(/Alternate text/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Caption/)).toBeInTheDocument()
  })

  it("marks a field as required while the if/then rule applies", async () => {
    // Arrange / Act
    render(<Form data={{ date: "1984", imageSrc: "/a.png" }} />)

    // Assert
    expect(await screen.findByLabelText(/Alternate text/)).toBeRequired()
    expect(screen.getByLabelText(/Caption/)).not.toBeRequired()
  })

  it("hides and clears the dependent fields when the sibling is removed", async () => {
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
})

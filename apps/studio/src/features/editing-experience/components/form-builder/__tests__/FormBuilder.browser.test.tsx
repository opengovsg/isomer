import type { Static } from "@sinclair/typebox"
import type { MutableRefObject } from "react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { Type } from "@sinclair/typebox"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { theme } from "~/theme"
import { ajv } from "~/utils/ajv"

import { ErrorProvider } from "../ErrorProvider"
import FormBuilder from "../FormBuilder"

vi.mock("~/env.mjs", () => ({
  env: {},
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {},
}))

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { pageId: "1", siteId: "1" } }),
}))

vi.mock("next/link", () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}))

vi.mock("next/image", () => ({
  default: () => null,
}))

const sampleSchema = Type.Object({
  title: Type.String({
    title: "Title",
    minLength: 1,
  }),
})

type SampleData = Static<typeof sampleSchema>

const validateSample = ajv.compile<SampleData>(sampleSchema)

const renderFormBuilder = ({
  data,
  handleChange,
  latestDataRef,
}: {
  data: SampleData
  handleChange: (data: SampleData) => void
  latestDataRef: MutableRefObject<SampleData | null>
}) =>
  render(
    <ThemeProvider theme={theme}>
      <ErrorProvider>
        <FormBuilder<SampleData>
          schema={sampleSchema}
          validateFn={validateSample}
          data={data}
          handleChange={handleChange}
          latestDataRef={latestDataRef}
        />
      </ErrorProvider>
    </ThemeProvider>,
  )

describe("FormBuilder latestDataRef", () => {
  it("captures valid edits synchronously before JsonForms debounced onChange fires", async () => {
    // Arrange
    const handleChange = vi.fn()
    const latestDataRef: MutableRefObject<SampleData | null> = { current: null }
    renderFormBuilder({
      data: { title: "Initial title" },
      handleChange,
      latestDataRef,
    })
    expect(latestDataRef.current).toEqual({ title: "Initial title" })

    const input = screen.getByRole("textbox")
    handleChange.mockClear()

    // Act
    fireEvent.change(input, { target: { value: "Updated title" } })

    // Assert
    expect(latestDataRef.current).toEqual({ title: "Updated title" })
    expect(handleChange).not.toHaveBeenCalled()

    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledWith({ title: "Updated title" })
    })
  })

  it("clears latestDataRef synchronously when an edit fails schema validation", () => {
    // Arrange
    const handleChange = vi.fn()
    const latestDataRef: MutableRefObject<SampleData | null> = { current: null }
    renderFormBuilder({
      data: { title: "Initial title" },
      handleChange,
      latestDataRef,
    })
    const input = screen.getByRole("textbox")

    // Act
    fireEvent.change(input, { target: { value: "" } })

    // Assert
    expect(latestDataRef.current).toBeNull()
  })
})

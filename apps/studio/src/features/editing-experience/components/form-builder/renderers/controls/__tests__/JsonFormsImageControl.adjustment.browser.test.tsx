import type { JsonFormsRendererRegistryEntry } from "@jsonforms/core"
import { JsonForms } from "@jsonforms/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { theme } from "~/theme"
import { ajv } from "~/utils/ajv"

import jsonFormsVerticalLayoutRenderer, {
  jsonFormsVerticalLayoutTester,
} from "../../layouts/JsonFormsVerticalLayout"
import JsonFormsImageControl, {
  jsonFormsImageControlTester,
} from "../JsonFormsImageControl"

vi.mock("~/env.mjs", () => ({
  env: {
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME: "user-content.example.com",
  },
}))
vi.mock("~/hooks/useQueryParse", () => ({
  useQueryParse: () => ({ siteId: 1, pageId: undefined, linkId: undefined }),
}))
vi.mock("~/hooks/useUploadLinkTarget", () => ({
  useUploadLinkTarget: () => ({ resourceId: "1" }),
}))

vi.mock("~/hooks/useAiAltTextGenerationEnabled", () => ({
  useAiAltTextGenerationEnabled: () => false,
}))

vi.mock("../../../hooks/useAdjustmentConfigForField", () => ({
  useAdjustmentConfigForField: () => ({
    fieldHost: { imageFit: "contain" },
    config: { ownsImageFitField: true },
  }),
}))
// Stubbed to keep FileAttachment's tRPC and upload deps out of this test.
vi.mock("~/components/PageEditor/FileAttachment", () => ({
  FileAttachment: () => <div data-testid="file-attachment" />,
}))
// useCollectionIndexVariant's queries never fire here. Stub the tRPC client
// so its useQuery calls don't need a provider.
vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      client: {
        ai: { generateAltText: { mutate: vi.fn() } },
      },
    }),
    resource: { getParentOf: { useQuery: () => ({ data: undefined }) } },
    folder: { getIndexpage: { useQuery: () => ({ data: undefined }) } },
    page: { readPageAndBlob: { useQuery: () => ({ data: undefined }) } },
  },
}))

const renderers: JsonFormsRendererRegistryEntry[] = [
  { tester: jsonFormsImageControlTester, renderer: JsonFormsImageControl },
  {
    tester: jsonFormsVerticalLayoutTester,
    renderer: jsonFormsVerticalLayoutRenderer,
  },
]

const schema = {
  type: "object",
  properties: {
    logoUrl: { type: "string", format: "image", title: "Logo" },
  },
} as const

const renderImageControl = (
  data: { logoUrl?: string },
  onChange: (change: { data: unknown }) => void = () => undefined,
) => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <JsonForms
          schema={schema}
          data={data}
          renderers={renderers}
          ajv={ajv}
          onChange={onChange}
        />
      </ThemeProvider>
    </QueryClientProvider>,
  )
}

// Regression. On an empty field, such as the favicon slot, the retained
// upload's key and editingOriginalKey were both undefined. They matched, and
// the control read `.file` off a null ref and crashed the page.
describe("JsonFormsImageControl", () => {
  it("renders an empty image field without crashing", () => {
    renderImageControl({})
    expect(screen.getByTestId("file-attachment")).toBeInTheDocument()
  })

  it("offers the image fit choice inline when Adjust is unavailable", async () => {
    const onChange = vi.fn()
    renderImageControl({ logoUrl: "https://example.com/logo.png" }, onChange)
    expect(
      screen.getByRole("radiogroup", { name: "Image display" }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Default (recommended)")).toBeInTheDocument()
    expect(screen.getByLabelText("Resize image to fit")).toBeChecked()

    fireEvent.click(screen.getByLabelText("Default (recommended)"))
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ imageFit: "cover" }),
        }),
      ),
    )
  })

  it("offers Replace image for an external image that can't be adjusted", () => {
    renderImageControl({ logoUrl: "https://placehold.co/600x400" })
    expect(screen.getByText("Replace image")).toBeInTheDocument()
    expect(screen.queryByText("Edit image")).not.toBeInTheDocument()
  })
})

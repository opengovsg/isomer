import type { JsonFormsRendererRegistryEntry } from "@jsonforms/core"
import { JsonForms } from "@jsonforms/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { Type } from "@sinclair/typebox"
import { render, waitFor } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { theme } from "~/theme"
import { ajv } from "~/utils/ajv"

import jsonFormsVerticalLayoutRenderer, {
  jsonFormsVerticalLayoutTester,
} from "../../layouts/JsonFormsVerticalLayout"
import JsonFormsProseControl, {
  jsonFormsProseControlTester,
} from "../JsonFormsProseControl"

const fetchIds = vi.hoisted(() => vi.fn())
// tRPC's useUtils is memoised, so the mock returns the same object each render.
const utils = vi.hoisted(() => ({
  site: {
    getConfig: {
      fetch: () => Promise.resolve({ url: "https://www.agency.gov.sg" }),
    },
  },
  resource: { getIdsByPermalinks: { fetch: fetchIds } },
}))

vi.mock("~/env.mjs", () => ({ env: {} }))

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { siteId: "1", pageId: "5" } }),
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => utils,
  },
}))

const schema = Type.Object({
  content: Type.Object({}, { title: "Content", format: "prose" }),
})

const renderers: JsonFormsRendererRegistryEntry[] = [
  { tester: jsonFormsProseControlTester, renderer: JsonFormsProseControl },
  {
    tester: jsonFormsVerticalLayoutTester,
    renderer: jsonFormsVerticalLayoutRenderer,
  },
]

// Feeds each change back in as `data`, like the editing drawer does.
const ProseForm = ({ onData }: { onData: (data: unknown) => void }) => {
  const [data, setData] = useState<unknown>({
    content: { type: "prose", content: [{ type: "paragraph" }] },
  })
  return (
    <JsonForms
      schema={schema}
      data={data}
      renderers={renderers}
      ajv={ajv}
      onChange={({ data: next }) => {
        setData(next)
        onData(next)
      }}
    />
  )
}

const getHrefs = (data: unknown) =>
  [...JSON.stringify(data).matchAll(/"href":"([^"]+)"/g)].map(
    (match) => match[1],
  )

describe("JsonFormsProseControl", () => {
  it("converts a pasted own-site link after the form round-trips the paste", async () => {
    // Arrange
    let resolveIds: (ids: Record<string, number>) => void = () => undefined
    fetchIds.mockReturnValue(
      new Promise((resolve) => {
        resolveIds = resolve
      }),
    )
    const onData = vi.fn()
    render(
      <ThemeProvider theme={theme}>
        <ProseForm onData={onData} />
      </ThemeProvider>,
    )
    const editorElement = document.querySelector<HTMLElement>(".ProseMirror")
    if (!editorElement) throw new Error("editor not rendered")
    editorElement.focus()

    // Act: paste, let the form feed it back, then answer the lookup
    const clipboardData = new DataTransfer()
    clipboardData.setData(
      "text/html",
      '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>',
    )
    editorElement.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitFor(() => expect(fetchIds).toHaveBeenCalled())
    await waitFor(() =>
      expect(getHrefs(onData.mock.lastCall?.[0])).toEqual([
        "https://www.agency.gov.sg/about-us",
      ]),
    )
    resolveIds({ "/about-us": 2 })

    // Assert
    await waitFor(() =>
      expect(getHrefs(onData.mock.lastCall?.[0])).toEqual(["[resource:1:2]"]),
    )
  })
})

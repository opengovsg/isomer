import type { IsomerSchema } from "@opengovsg/isomer-components"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useEffect, useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { EditPageDrawer } from "../EditPageDrawer"

vi.mock("next/router", () => ({
  useRouter: () => ({
    isReady: true,
    pathname: "/sites/[siteId]/pages/[pageId]",
    query: { pageId: "1", siteId: "1" },
    replace: vi.fn(),
  }),
}))

vi.mock("~/components/PageEditor/ComponentSelector", () => ({
  default: () => null,
}))
vi.mock("../CollectionEditorStateDrawer", () => ({ default: () => null }))
vi.mock("../ComplexEditorStateDrawer", () => ({ default: () => null }))
vi.mock("../DatabaseEditorStateDrawer", () => ({ default: () => null }))
vi.mock("../HeroEditorDrawer", () => ({ default: () => null }))
vi.mock("../HistoryStateDrawer", () => ({ HistoryStateDrawer: () => null }))
vi.mock("../MetadataEditorStateDrawer", () => ({ default: () => null }))
vi.mock("../RawJsonEditorModeStateDrawer", () => ({ default: () => null }))
vi.mock("../RootStateDrawer", () => ({ default: () => null }))
vi.mock("../SiderailOrderingEditorStateDrawer", () => ({
  default: () => null,
}))

vi.mock("../../TipTapProseComponent", async () => {
  const React = await import("react")

  return {
    default: function ProseMountProbe({
      content,
    }: {
      content: {
        content?: { content?: { text?: string }[] }[]
      }
    }) {
      const [initial] = React.useState(content)
      const text = initial.content?.[0]?.content?.[0]?.text ?? ""
      return <div>{text}</div>
    },
  }
})

const prose = (text: string) => ({
  type: "prose" as const,
  content: [
    {
      type: "paragraph" as const,
      content: [{ type: "text" as const, text }],
    },
  ],
})

const PAGE: IsomerSchema = {
  version: "0.1.0",
  layout: "content",
  page: { title: "About us" },
  content: [prose("First block"), prose("Second block")],
}

const Harness = () => {
  const { setCurrActiveIdx, setDrawerState } = useEditorDrawerContext()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setCurrActiveIdx(0)
    setDrawerState({ state: "nativeEditor" })
    setReady(true)
  }, [setCurrActiveIdx, setDrawerState])

  if (!ready) return null

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCurrActiveIdx(1)
          setDrawerState({ state: "nativeEditor" })
        }}
      >
        Open second block
      </button>
      <EditPageDrawer />
    </>
  )
}

describe("EditPageDrawer", () => {
  it("loads the newly selected prose block instead of keeping the previous editor document", async () => {
    // Arrange
    render(
      <ThemeProvider theme={theme}>
        <EditorDrawerProvider
          initialPageState={PAGE}
          type={ResourceType.Page}
          permalink="/about"
          siteId={1}
          pageId={1}
          updatedAt={new Date()}
          title="About us"
        >
          <Harness />
        </EditorDrawerProvider>
      </ThemeProvider>,
    )
    await waitFor(() => {
      expect(screen.getByText("First block")).toBeTruthy()
    })

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Open second block" }))

    // Assert
    expect(screen.getByText("Second block")).toBeTruthy()
    expect(screen.queryByText("First block")).toBeNull()
  })
})

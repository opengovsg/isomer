import type { IsomerSchema } from "@opengovsg/isomer-components"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useEffect } from "react"
import { describe, expect, it, vi } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { inferAsProse } from "../../utils/inferAsProse"
import ComplexEditorStateDrawer from "../Drawer/ComplexEditorStateDrawer"
import TipTapProseComponent from "../TipTapProseComponent"

const noop = vi.hoisted(() => vi.fn())
const formBuilderBlocks = vi.hoisted(() => [] as string[])

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { pageId: "1", siteId: "1" } }),
}))
vi.mock("~/lib/posthogCapture", () => ({ captureSiteEvent: noop }))
vi.mock("~/utils/trpc", () => ({
  trpc: {
    page: {
      updatePageBlob: {
        useMutation: () => ({
          mutateAsync: () => Promise.resolve(undefined),
          isPending: false,
        }),
      },
    },
    useUtils: () => ({
      page: {
        readPage: { invalidate: noop },
        readPageAndBlob: { invalidate: noop },
      },
    }),
  },
}))
vi.mock("../../hooks/useTextEditor/useTextEditor", () => ({
  useTextEditor: () => ({}),
}))
vi.mock("~/hooks/useUploadAssetMutation", () => ({
  useUploadAssetMutation: () => ({ mutateAsync: noop, isPending: false }),
}))
vi.mock("../form-builder/FormBuilder", () => ({
  default: ({ data }: { data: { type: string } }) => {
    formBuilderBlocks.push(data.type)
    return <div />
  },
}))
vi.mock("../form-builder/renderers/TipTapEditor", () => ({
  TiptapTextEditor: () => <div />,
}))

const PROSE = { type: "prose", content: [{ type: "paragraph" }] }
const IMAGE = { type: "image", src: "/a.png", alt: "a" }
const CALLOUT = { type: "callout", content: { type: "prose", content: [] } }

const pageState = (content: unknown[]) =>
  ({
    version: "0.1.0",
    layout: "content",
    page: { title: "About us", description: "About us" },
    content,
  }) as unknown as IsomerSchema

// Mirrors EditPageDrawer's "root" / "nativeEditor" / "complexEditor" cases.
function Drawer({ state }: { state: "nativeEditor" | "complexEditor" }) {
  const {
    drawerState,
    previewPageState,
    currActiveIdx,
    setDrawerState,
    setCurrActiveIdx,
  } = useEditorDrawerContext()
  useEffect(() => {
    setCurrActiveIdx(0)
    setDrawerState({ state })
  }, [setCurrActiveIdx, setDrawerState, state])

  if (drawerState.state === "root") return <div>ROOT</div>
  if (drawerState.state === "complexEditor") return <ComplexEditorStateDrawer />
  const component = previewPageState.content[currActiveIdx]
  if (!component) return <div />
  return <TipTapProseComponent content={inferAsProse(component)} />
}

const deleteFirstBlock = async (
  content: unknown[],
  state: "nativeEditor" | "complexEditor",
) => {
  render(
    <ThemeProvider theme={theme}>
      <EditorDrawerProvider
        initialPageState={pageState(content)}
        type={ResourceType.Page}
        permalink="/about"
        siteId={1}
        pageId={1}
        updatedAt={new Date()}
        title="About us"
      >
        <Drawer state={state} />
      </EditorDrawerProvider>
    </ThemeProvider>,
  )

  fireEvent.click(await screen.findByRole("button", { name: "Delete block" }))
  fireEvent.click(await screen.findByRole("button", { name: "Yes, delete" }))
  await waitFor(() => expect(screen.getByText("ROOT")).toBeInTheDocument())
}

describe("deleting a block resets the drawer before the shifted page renders", () => {
  it("prose block followed by a non-prose block", async () => {
    const consoleError = vi.spyOn(console, "error")
    await deleteFirstBlock([PROSE, IMAGE], "nativeEditor")
    expect(consoleError).not.toHaveBeenCalled()
  })

  it("complex block never shows the next block's form", async () => {
    await deleteFirstBlock([IMAGE, CALLOUT], "complexEditor")
    expect(formBuilderBlocks).toContain("image")
    expect(formBuilderBlocks).not.toContain("callout")
  })
})

import type * as DesignSystemReact from "@opengovsg/design-system-react"
import type { IsomerSchema } from "@opengovsg/isomer-components"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { DEFAULT_CHILDREN_PAGES_BLOCK } from "@opengovsg/isomer-components"
import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import ComponentSelector from "~/components/PageEditor/ComponentSelector"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { inferAsProse } from "../../../utils/inferAsProse"
import TipTapProseComponent from "../../TipTapProseComponent"
import ComplexEditorStateDrawer from "../ComplexEditorStateDrawer"
import RootStateDrawer from "../RootStateDrawer"

const noop = vi.hoisted(() => vi.fn())
const toastMock = vi.hoisted(() => vi.fn())
// When set, the mocked updatePageBlob mutation fails with this error.
const saveError = vi.hoisted(() => ({ current: null as Error | null }))
const scheduledAt = vi.hoisted(() => ({ current: null as string | null }))
const reorderPending = vi.hoisted(() => ({ current: false }))
const reorderError = vi.hoisted(() => ({ current: null as Error | null }))

vi.mock("@opengovsg/design-system-react", async (importOriginal) => {
  const actual = await importOriginal<typeof DesignSystemReact>()
  return { ...actual, useToast: () => toastMock }
})

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { pageId: "1", siteId: "1" } }),
}))

vi.mock("next/image", () => ({
  default: () => null,
}))

vi.mock("next/link", () => ({
  default: (props: { children?: unknown }) => props.children ?? null,
}))

// The real editors import modules that read ~/env.mjs at load time. Browser
// mode has no process.env, so stub the values those modules touch.
vi.mock("~/env.mjs", () => ({
  env: {
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME: "user-content.example.com",
  },
}))

vi.mock("posthog-js", () => ({ default: { capture: noop } }))

vi.mock("~/hooks/useIsUserIsomerAdmin", () => ({
  useIsUserIsomerAdmin: () => ({ isAdmin: false, isLoading: false }),
}))

vi.mock("~/hooks/useUploadAssetMutation", () => ({
  useUploadAssetMutation: () => ({ mutateAsync: noop, isPending: false }),
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {
    page: {
      readPage: {
        useSuspenseQuery: () => [{ scheduledAt: scheduledAt.current }],
      },
      reorderBlock: {
        useMutation: (options: { onError?: (error: Error) => void }) => ({
          mutate: () => {
            if (reorderError.current) options.onError?.(reorderError.current)
          },
          isPending: reorderPending.current,
        }),
      },
      updatePageBlob: {
        useMutation: (options: { onError?: (e: Error) => void }) => ({
          // Real tRPC routes a failure to the mutation-level onError handler.
          mutate: () => {
            if (saveError.current) options.onError?.(saveError.current)
          },
          isPending: false,
        }),
      },
    },
    asset: {
      getPresignedPutUrl: {
        useMutation: () => ({ mutateAsync: noop }),
      },
      uploadSvg: {
        useMutation: () => ({ mutateAsync: noop }),
      },
    },
    useUtils: () => ({
      page: {
        readPage: { invalidate: noop },
        readPageAndBlob: { invalidate: noop },
      },
      collection: {
        countFilterUsage: { invalidate: noop },
      },
    }),
  },
}))

const SEARCH_PAGE: IsomerSchema = {
  page: { title: "Search", description: "Search results" },
  layout: "search",
  content: [],
  version: "0.1.0",
}

const CONTENT_PAGE: IsomerSchema = {
  page: { title: "About us", description: "About us" },
  layout: "content",
  content: [],
  version: "0.1.0",
}

const buttonBlock = (buttonLabel: string) =>
  ({
    type: "button",
    alignment: "left",
    buttonLabel,
    buttonUrl: "https://www.example.com",
  }) satisfies IsomerSchema["content"][number]

const TWO_BUTTONS_PAGE: IsomerSchema = {
  ...CONTENT_PAGE,
  content: [buttonBlock("First action"), buttonBlock("Second action")],
}

function contentSummary(content: IsomerSchema["content"]) {
  return content
    .map((block) => {
      if (block.type === "button") return block.buttonLabel
      if (block.type === "childrenpages") {
        const name = block.isHidden ? "childrenpages:hidden" : "childrenpages"
        const order = block.childrenPagesOrdering
        return order && order.length > 0 ? `${name}[${order.join(",")}]` : name
      }
      return block.type
    })
    .join("|")
}

function InsertFlow() {
  const { addedBlockIndex, currActiveIdx, drawerState, savedPageState } =
    useEditorDrawerContext()

  return (
    <>
      <div data-testid="page-content">
        {contentSummary(savedPageState.content)}
      </div>
      <div data-testid="drawer-state">{drawerState.state}</div>
      <div data-testid="curr-active-idx">{currActiveIdx}</div>
      <div data-testid="added-block-index">{addedBlockIndex ?? ""}</div>
      {drawerState.state === "root" ? (
        <RootStateDrawer />
      ) : drawerState.state === "addBlock" ? (
        <ComponentSelector />
      ) : (
        <div>editor open</div>
      )}
    </>
  )
}

function EditorFlow() {
  const {
    addedBlockIndex,
    currActiveIdx,
    drawerState,
    previewPageState,
    savedPageState,
  } = useEditorDrawerContext()
  const activeBlock = previewPageState.content[currActiveIdx]

  return (
    <>
      <div data-testid="page-content">
        {contentSummary(savedPageState.content)}
      </div>
      <div data-testid="preview-content">
        {contentSummary(previewPageState.content)}
      </div>
      <div data-testid="drawer-state">{drawerState.state}</div>
      <div data-testid="curr-active-idx">{currActiveIdx}</div>
      <div data-testid="added-block-index">{addedBlockIndex ?? ""}</div>
      {drawerState.state === "root" ? (
        <RootStateDrawer />
      ) : drawerState.state === "addBlock" ? (
        <ComponentSelector />
      ) : drawerState.state === "nativeEditor" && activeBlock ? (
        <TipTapProseComponent content={inferAsProse(activeBlock)} />
      ) : drawerState.state === "complexEditor" ? (
        <ComplexEditorStateDrawer />
      ) : null}
    </>
  )
}

const renderEditorFlow = (
  pageState: IsomerSchema,
  type: ResourceType = ResourceType.Page,
) =>
  render(
    <ThemeProvider theme={theme}>
      <EditorDrawerProvider
        initialPageState={pageState}
        type={type}
        permalink="about-us"
        siteId={1}
        pageId={1}
        updatedAt={new Date("2026-12-14T00:00:00.000Z")}
        title="About us"
      >
        <EditorFlow />
      </EditorDrawerProvider>
    </ThemeProvider>,
  )

function expectEditorOpenAt(
  index: number,
  state: "complexEditor" | "nativeEditor",
) {
  expect(screen.getByTestId("drawer-state").textContent).toBe(state)
  expect(screen.getByTestId("curr-active-idx").textContent).toBe(String(index))
  expect(screen.getByTestId("added-block-index").textContent).toBe(
    String(index),
  )
}

const renderInsertFlow = (
  pageState: IsomerSchema,
  type: ResourceType = ResourceType.Page,
) =>
  render(
    <ThemeProvider theme={theme}>
      <EditorDrawerProvider
        initialPageState={pageState}
        type={type}
        permalink="about-us"
        siteId={1}
        pageId={1}
        updatedAt={new Date()}
        title="About us"
      >
        <InsertFlow />
      </EditorDrawerProvider>
    </ThemeProvider>,
  )

const pickButtonBlock = () => {
  fireEvent.click(
    screen.getByRole("button", {
      name: /Add one or two buttons that link somewhere/,
    }),
  )
}

const renderDrawer = ({
  pageState,
  permalink,
  title,
  type = ResourceType.Page,
}: {
  pageState: IsomerSchema
  permalink: string
  title: string
  type?: ResourceType
}) =>
  render(
    <ThemeProvider theme={theme}>
      <EditorDrawerProvider
        initialPageState={pageState}
        type={type}
        permalink={permalink}
        siteId={1}
        pageId={1}
        updatedAt={new Date()}
        title={title}
      >
        <RootStateDrawer />
      </EditorDrawerProvider>
    </ThemeProvider>,
  )

describe("RootStateDrawer", () => {
  beforeEach(() => {
    toastMock.mockClear()
    saveError.current = null
    scheduledAt.current = null
    reorderPending.current = false
    reorderError.current = null
  })

  it("does not allow adding blocks on the system Search page", () => {
    // Arrange / Act
    renderDrawer({
      pageState: SEARCH_PAGE,
      permalink: "search",
      title: "Search",
    })

    // Assert
    expect(screen.queryByRole("button", { name: "Add block" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Add a new block" })).toBeNull()
    expect(screen.queryByText("Custom blocks")).toBeNull()
  })

  it("allows adding blocks on a regular content page", () => {
    // Arrange / Act
    renderDrawer({
      pageState: CONTENT_PAGE,
      permalink: "about-us",
      title: "About us",
    })

    // Assert
    expect(screen.queryByRole("button", { name: "Add block" })).not.toBeNull()
    expect(screen.queryByText("Custom blocks")).not.toBeNull()
  })

  it("shows an error toast when saving the index-page conversion fails", () => {
    // Arrange — an IndexPage with a custom layout shows the conversion
    // infobox; drive the real preview → accept → save path.
    saveError.current = new Error("network down")
    renderDrawer({
      pageState: CONTENT_PAGE,
      permalink: "about-us",
      title: "About us",
      type: ResourceType.IndexPage,
    })
    fireEvent.click(
      screen.getByRole("button", { name: "Preview what this looks like" }),
    )
    fireEvent.click(screen.getByRole("button", { name: "Accept this change" }))

    // Act — confirming runs handleSaveConversionToIndexPage; the mocked
    // save fails and must surface an error toast instead of failing silent.
    fireEvent.click(screen.getByRole("button", { name: "Accept changes" }))

    // Assert
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Failed to convert page",
        description: "network down",
        status: "error",
      }),
    )
  })

  it("has no in-list insert controls when the custom list is empty", () => {
    renderInsertFlow(CONTENT_PAGE)

    expect(
      screen.queryByRole("button", {
        name: /Add block (before|after)/,
      }),
    ).toBeNull()
    expect(screen.getByRole("button", { name: "Add block" })).toBeTruthy()
  })

  it("inserts a block after the hovered custom block and opens it", () => {
    renderInsertFlow(TWO_BUTTONS_PAGE)

    const [firstInsertAfterButton] = screen.getAllByRole("button", {
      name: "Add block after Button block",
    })
    fireEvent.click(firstInsertAfterButton!)
    expect(screen.getByText("Add a new block")).toBeTruthy()
    expect(screen.getByText("Adds after Button block")).toBeTruthy()
    pickButtonBlock()

    expectEditorOpenAt(1, "complexEditor")
    expect(screen.getByTestId("page-content").textContent).toBe(
      "First action|Enter your button text.|Second action",
    )
  })

  it("still appends when Add block in the header is used", () => {
    renderInsertFlow(TWO_BUTTONS_PAGE)

    fireEvent.click(screen.getByRole("button", { name: "Add block" }))
    expect(screen.getByText("Click a block to add to the page")).toBeTruthy()
    pickButtonBlock()

    expectEditorOpenAt(2, "complexEditor")
    expect(screen.getByTestId("page-content").textContent).toBe(
      "First action|Second action|Enter your button text.",
    )
  })

  it("inserts at the lower visible block when a hidden child-pages block sits between them", () => {
    renderInsertFlow({
      ...CONTENT_PAGE,
      content: [
        buttonBlock("First action"),
        { ...DEFAULT_CHILDREN_PAGES_BLOCK, isHidden: true },
        buttonBlock("Second action"),
      ],
    })

    const [firstInsertAfterButton] = screen.getAllByRole("button", {
      name: "Add block after Button block",
    })
    fireEvent.click(firstInsertAfterButton!)
    expect(screen.getByText("Adds after Button block")).toBeTruthy()
    pickButtonBlock()

    expectEditorOpenAt(2, "complexEditor")
    expect(screen.getByTestId("page-content").textContent).toBe(
      "First action|childrenpages:hidden|Enter your button text.|Second action",
    )
  })

  it("inserts the first custom block under a fixed hero", () => {
    renderInsertFlow(
      {
        page: { title: "Home", description: "Home" },
        layout: "homepage",
        version: "0.1.0",
        content: [
          {
            type: "hero",
            variant: "block",
            title: "Welcome",
            backgroundUrl: "/placeholder_no_image.png",
          },
          buttonBlock("First action"),
        ],
      },
      ResourceType.RootPage,
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: "Add block before Button block",
      }),
    )
    expect(screen.getByText("Adds before Button block")).toBeTruthy()
    fireEvent.click(
      screen.getByRole("button", {
        name: /Display a quote or testimonial/,
      }),
    )

    expectEditorOpenAt(1, "complexEditor")
    expect(screen.getByTestId("page-content").textContent).toBe(
      "hero|blockquote|First action",
    )
  })

  it("moves a hidden child-pages block into the chosen gap", () => {
    renderInsertFlow(
      {
        ...CONTENT_PAGE,
        content: [
          { ...DEFAULT_CHILDREN_PAGES_BLOCK, isHidden: true },
          buttonBlock("First action"),
          buttonBlock("Second action"),
        ],
      },
      ResourceType.IndexPage,
    )

    const [insertAfterFirst] = screen.getAllByRole("button", {
      name: "Add block after Button block",
    })
    fireEvent.click(insertAfterFirst!)
    fireEvent.click(
      screen.getByRole("button", {
        name: /Automatically display all child pages/,
      }),
    )

    expectEditorOpenAt(1, "complexEditor")
    expect(screen.getByTestId("page-content").textContent).toBe(
      "First action|childrenpages|Second action",
    )
  })

  it("restores a hidden child-pages block in place from the header Add block", () => {
    renderInsertFlow(
      {
        ...CONTENT_PAGE,
        content: [
          { ...DEFAULT_CHILDREN_PAGES_BLOCK, isHidden: true },
          buttonBlock("First action"),
        ],
      },
      ResourceType.IndexPage,
    )

    fireEvent.click(screen.getByRole("button", { name: "Add block" }))
    fireEvent.click(
      screen.getByRole("button", {
        name: /Automatically display all child pages/,
      }),
    )

    expectEditorOpenAt(0, "complexEditor")
    expect(screen.getByTestId("page-content").textContent).toBe(
      "childrenpages|First action",
    )
  })

  it("hides in-list insert controls while the page is scheduled", () => {
    scheduledAt.current = "2026-12-20T00:00:00.000Z"

    renderInsertFlow(TWO_BUTTONS_PAGE)

    expect(
      screen.queryByRole("button", {
        name: /Add block (before|after)/,
      }),
    ).toBeNull()
  })

  it("hides in-list insert controls while a reorder is still saving", () => {
    reorderPending.current = true

    renderInsertFlow(TWO_BUTTONS_PAGE)

    expect(
      screen.queryByRole("button", {
        name: /Add block (before|after)/,
      }),
    ).toBeNull()
    expect(
      document.querySelector("[data-rfd-drag-handle-draggable-id]"),
    ).toBeNull()
    expect(screen.getByRole("button", { name: /First action/ })).toBeTruthy()
  })

  it("restores the previous order when a reorder fails", () => {
    reorderError.current = new Error("network down")
    renderInsertFlow(TWO_BUTTONS_PAGE)

    const handle = document.querySelector("[data-rfd-drag-handle-draggable-id]")
    expect(handle).toBeTruthy()
    fireEvent.keyDown(handle!, { key: " ", code: "Space", keyCode: 32 })
    fireEvent.keyDown(document, { key: "ArrowDown", keyCode: 40 })
    fireEvent.keyDown(document, { key: " ", code: "Space", keyCode: 32 })

    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Failed to update blocks",
        description: "network down",
        status: "error",
      }),
    )
    expect(screen.getByTestId("page-content").textContent).toBe(
      "First action|Second action",
    )
  })

  it("discards a new text block without opening the next block as prose", () => {
    renderEditorFlow({
      ...CONTENT_PAGE,
      content: [
        {
          type: "image",
          src: "/placeholder_no_image.png",
          alt: "A photo of the building",
          size: "default",
        },
      ],
    })

    fireEvent.click(
      screen.getByRole("button", { name: "Add block before Image block" }),
    )
    fireEvent.click(
      screen.getByRole("button", {
        name: /Add text, links, lists, and tables/,
      }),
    )
    expectEditorOpenAt(0, "nativeEditor")

    fireEvent.click(
      screen.getByRole("button", { name: "Return to previous step" }),
    )

    expect(screen.getByTestId("drawer-state").textContent).toBe("root")
    expect(screen.getByTestId("added-block-index").textContent).toBe("")
    expect(screen.getByTestId("page-content").textContent).toBe("image")
  })

  it("puts a restored child-pages block back when the add is discarded", () => {
    renderEditorFlow(
      {
        ...CONTENT_PAGE,
        content: [
          {
            ...DEFAULT_CHILDREN_PAGES_BLOCK,
            isHidden: true,
            childrenPagesOrdering: ["alpha", "beta"],
          },
          buttonBlock("First action"),
          buttonBlock("Second action"),
        ],
      },
      ResourceType.IndexPage,
    )

    const [insertAfterFirst] = screen.getAllByRole("button", {
      name: "Add block after Button block",
    })
    fireEvent.click(insertAfterFirst!)
    fireEvent.click(
      screen.getByRole("button", {
        name: /Automatically display all child pages/,
      }),
    )
    expect(screen.getByTestId("page-content").textContent).toBe(
      "First action|childrenpages[alpha,beta]|Second action",
    )

    fireEvent.click(
      screen.getByRole("button", { name: "Return to previous step" }),
    )

    expect(screen.getByTestId("drawer-state").textContent).toBe("root")
    expect(screen.getByTestId("page-content").textContent).toBe(
      "childrenpages:hidden[alpha,beta]|First action|Second action",
    )
    expect(screen.getByTestId("preview-content").textContent).toBe(
      "childrenpages:hidden[alpha,beta]|First action|Second action",
    )
  })
})

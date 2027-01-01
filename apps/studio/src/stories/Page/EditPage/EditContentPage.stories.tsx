import type { IsomerComponent } from "@opengovsg/isomer-components"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { Editor } from "@tiptap/react"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import {
  getReviewItemsKey,
  saveReviewItems,
} from "~/features/editing-experience/components/ReviewChecklist/reviewItemsStorage"
import EditPage from "~/pages/sites/[siteId]/pages/[pageId]"
import { createBannerGbParameters } from "~/stories/utils/growthbook"
import { ResourceState } from "~prisma/generated/generatedEnums"

const COMMON_HANDLERS = [
  meHandlers.me(),
  pageHandlers.listWithoutRoot.default(),
  pageHandlers.updatePageBlob.default(),
  pageHandlers.getRootPage.default(),
  pageHandlers.countWithoutRoot.default(),
  sitesHandlers.getLocalisedSitemap.default(),
  sitesHandlers.getTheme.default(),
  sitesHandlers.getConfig.default(),
  sitesHandlers.getFooter.default(),
  sitesHandlers.getNavbar.default(),
  sitesHandlers.getLocalisedSitemap.default(),
  resourceHandlers.getChildrenOf.default(),
  resourceHandlers.getWithFullPermalink.default(),
  resourceHandlers.getAncestryStack.default(),
  resourceHandlers.getBatchAncestryWithSelf.default(),
  resourceHandlers.getMetadataById.content(),
  resourceHandlers.getRolesFor.admin(),
  pageHandlers.readPageAndBlob.content(),
  pageHandlers.readPage.content(),
  pageHandlers.getFullPermalink.content(),
]

const meta: Meta<typeof EditPage> = {
  title: "Pages/Edit Page/Content Page",
  component: EditPage,
  parameters: {
    getLayout: EditPage.getLayout,
    msw: {
      handlers: COMMON_HANDLERS,
    },
    nextjs: {
      router: {
        query: {
          siteId: "1",
          pageId: "1",
        },
        pathname: "/sites/[siteId]/pages/[pageId]",
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof EditPage>

export const MadeFromDocument: Story = {
  beforeEach: () => {
    saveReviewItems("1", [
      { type: "aiSummary" },
      { type: "visualsNotAdded", count: 1 },
      { type: "visualsNotAdded", count: 2 },
      { type: "aiAltText", alt: "Residents planting herbs in raised beds" },
      { type: "aiTitle", title: "How much you can get" },
      { type: "leftOut", text: "Community Garden Grant" },
      {
        type: "addedAsText",
        text: "For help, call us or write in.",
      },
      { type: "blockAsText", blockType: "steps" },
      { type: "charactersRemoved", characters: "① ②" },
    ])
    return () => window.localStorage.removeItem(getReviewItemsKey(1))
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await screen.findByText("Check your page before you publish")
    await expect(screen.getByText(/3 visuals weren't added/i)).toBeVisible()
  },
}

export const DismissedChecklist: Story = {
  ...MadeFromDocument,
  play: async (context) => {
    const screen = within(context.canvasElement)
    await MadeFromDocument.play?.(context)
    await userEvent.click(
      screen.getByRole("button", { name: "Dismiss checklist" }),
    )

    await expect(
      screen.queryByText("Check your page before you publish"),
    ).toBeNull()
    await expect(window.localStorage.getItem(getReviewItemsKey(1))).toBeNull()
  },
}

/** TipTap BubbleMenu portals into the story iframe body. */
function withinPortals(canvasElement: HTMLElement) {
  return within(canvasElement.ownerDocument.body)
}

// Document position at the start of the nth table cell (tableCell /
// tableHeader), 0-indexed in reading order. Used to forge a CellSelection
// in play functions. Storybook can't drive a real mouse drag across cells.
const nthCellPos = (editor: Editor, index: number): number => {
  let seen = 0
  let found: number | null = null
  editor.state.doc.descendants((node, pos) => {
    if (found !== null) return false
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      if (seen === index) {
        found = pos
        return false
      }
      seen += 1
    }
    return true
  })
  if (found === null) {
    throw new Error(`Could not find cell at index ${index}`)
  }
  return found
}

const getEditorFromCanvas = (canvasElement: HTMLElement): Editor => {
  const proseMirrorEl = canvasElement.querySelector<
    HTMLElement & { editor?: Editor }
  >(".ProseMirror")
  const editor = proseMirrorEl?.editor
  if (!editor) throw new Error("Editor did not mount")
  return editor
}

export const Default: Story = {}
export const Wordbreak: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = await canvas.findByRole("button", {
      name: /This is a prose block/i,
    })
    await userEvent.click(button)

    const textbox = await canvas.findByRole("textbox")
    await userEvent.type(
      textbox,
      "long words should be preserved: supercalifragilisticexpialidocious",
    )
  },
}

export const EditFixedBlockState: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = await canvas.findByRole("button", {
      name: /Content page header/i,
    })
    await userEvent.click(button)
  },
}

export const SaveToast: Story = {
  play: async ({ canvasElement, ...rest }) => {
    await EditFixedBlockState.play?.({ canvasElement, ...rest })
    const canvas = within(canvasElement)
    const saveButton = await canvas.findByRole("button", {
      name: /Save changes/i,
    })
    await userEvent.click(saveButton)
  },
}

const TIMELINE_BLOCK: IsomerComponent = {
  type: "timeline",
  title: "This is a timeline block",
  subtitle: "The first decade.",
  entries: [
    {
      date: "1981",
      imageSrc: "https://placehold.co/900x600",
      imageAlt: "Passengers in the departure hall on opening day",
      imageCaption: "Image source: National Archives",
      title: "The first terminal opens",
      description: "Passengers use it from July.",
    },
    {
      date: "1984",
      title: "The authority becomes a statutory board",
    },
    {
      date: "1990",
      title: "A second terminal",
      description: "The second terminal opens.",
    },
  ],
}

const TIMELINE_HANDLERS = [
  pageHandlers.readPageAndBlob.content([TIMELINE_BLOCK]),
  ...COMMON_HANDLERS,
]

export const EditTimeline: Story = {
  parameters: { msw: { handlers: TIMELINE_HANDLERS } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = await canvas.findByRole("button", {
      name: /This is a timeline block/i,
    })
    await userEvent.click(button)
    await canvas.findByText(/You can add up to 30 entries/i)
  },
}

export const EditTimelineEntry: Story = {
  parameters: { msw: { handlers: TIMELINE_HANDLERS } },
  play: async (context) => {
    await EditTimeline.play?.(context)
    const canvas = within(context.canvasElement)
    const entryButton = await canvas.findByRole("button", { name: /1981/i })
    await userEvent.click(entryButton)
    await canvas.findByRole("textbox", { name: /date/i })
  },
}

// An entry with an image and no alternate text can't be saved.
export const EditTimelineEntryMissingAltText: Story = {
  parameters: {
    msw: {
      handlers: [
        pageHandlers.readPageAndBlob.content([
          {
            type: "timeline",
            entries: [
              {
                date: "1986",
                imageSrc: "https://placehold.co/900x600",
                title: "Work starts on a second runway",
              },
            ],
          },
        ]),
        ...COMMON_HANDLERS,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // With no title, the block is listed as "Timeline".
    const button = await canvas.findByRole("button", { name: /^Timeline/i })
    await userEvent.click(button)
    const entryButton = await canvas.findByRole("button", { name: /1986/i })
    await userEvent.click(entryButton)
    await canvas.findByText(/Alternate text cannot be empty/i)
  },
}

export const AddBlock: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = await canvas.findByRole("button", { name: /add block/i })
    await userEvent.click(button)
  },
}

export const PublishedState: Story = {
  parameters: {
    msw: {
      handlers: [
        pageHandlers.readPage.content({
          state: ResourceState.Published,
          draftBlobId: null,
        }),
        ...COMMON_HANDLERS,
      ],
    },
  },
}

export const WithBanner: Story = {
  parameters: {
    growthbook: [
      createBannerGbParameters({
        variant: "info",
        message: "This is a test banner",
      }),
    ],
  },
}

export const AddTextBlock: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await AddBlock.play?.(context)

    await userEvent.click(
      canvas.getByRole("button", {
        name: /Add text, links, lists, and tables./i,
      }),
    )
  },
}

export const LinkModal: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await AddTextBlock.play?.(context)

    await userEvent.click(canvas.getByRole("button", { name: /link/i }))
  },
}

export const AddTable: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await AddTextBlock.play?.(context)

    await userEvent.click(
      await canvas.findByRole("button", { name: /^table$/i }),
    )
  },
}

export const ActiveTableToolbar: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await AddTextBlock.play?.(context)

    // Outside a table: superscript/subscript are not on the main toolbar.
    // They live in the RTE overflow popover (aria-label "More options").
    await expect(
      canvas.queryAllByRole("button", { name: /^superscript$/i }),
    ).toHaveLength(0)
    const overflowTrigger = await canvas.findByRole("button", {
      name: /^more options$/i,
    })
    await userEvent.click(overflowTrigger)
    await expect(overflowTrigger).toHaveAttribute("aria-expanded", "true")
    await canvas.findByRole("button", { name: /^superscript$/i })
    await expect(
      canvas.queryAllByRole("button", { name: /^superscript$/i }),
    ).toHaveLength(1)
    await userEvent.keyboard("{Escape}")

    // Clicking "Table" only opens the size-picker popover. A cell still
    // needs to be picked to actually insert a table and put the cursor
    // inside it (see TableSizePicker.tsx).
    const tableButton = await canvas.findByRole("button", {
      name: /^table$/i,
    })
    await userEvent.click(tableButton)
    await expect(tableButton).toHaveAttribute("aria-expanded", "true")
    await userEvent.click(
      await canvas.findByRole("button", { name: /^1 by 1 table$/i }),
    )

    // Inside a table: promoted directly onto the main toolbar, and no longer
    // duplicated under "More options" (removed from that list entirely).
    await canvas.findByRole("button", { name: /^superscript$/i })
    await canvas.findByRole("button", { name: /^subscript$/i })
    await expect(
      canvas.queryAllByRole("button", { name: /^superscript$/i }),
    ).toHaveLength(1)

    // Divider is also table-inapplicable, so "More options" has nothing left
    // to show and the RTE overflow menu unmounts while the cursor is inside a table.
    await expect(
      canvas.queryAllByRole("button", {
        name: /^more options$/i,
        hidden: true,
      }),
    ).toHaveLength(0)
  },
}

// Navigate into a text block, insert a table, select a body row. The
// contextual TableBubbleMenu should appear with row actions.
export const TableBubbleMenu: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await AddTextBlock.play?.(context)

    // Clicking "Table" only opens the size-picker popover. A cell still
    // needs to be picked to actually insert a table (see TableSizePicker.tsx).
    await userEvent.click(canvas.getByRole("button", { name: /^table$/i }))
    await userEvent.click(
      await canvas.findByRole("button", { name: /^3 by 3 table$/i }),
    )

    await waitFor(() =>
      expect(canvasElement.querySelector("table")).toBeTruthy(),
    )

    const editor = getEditorFromCanvas(canvasElement)
    // Default insertTable is 3x3 with a header row; cells 3-5 are the first body row.
    editor
      .chain()
      .focus()
      .setCellSelection({
        anchorCell: nthCellPos(editor, 3),
        headCell: nthCellPos(editor, 5),
      })
      .run()

    const portals = withinPortals(canvasElement)
    // Row/column actions live behind the portaled pencil trigger. Click to open.
    await userEvent.click(
      await portals.findByRole("button", { name: "Table actions" }),
    )

    await waitFor(() =>
      expect(portals.getByText("Delete row")).toBeInTheDocument(),
    )
    await expect(portals.getByText("Add row above")).toBeInTheDocument()
  },
}

// Nested editors grow for every user. These stories render on a short
// screen because that is where the growth and the sticky toolbar matter most:
// GSIB laptops (1366×768 at about 110% zoom) leave roughly 600px of viewport.
const SHORT_VIEWPORT = {
  viewport: {
    viewports: {
      lg: {
        name: "Short laptop",
        styles: { width: "1240px", height: "600px" },
      },
    },
    defaultViewport: "lg",
  },
} satisfies Story["parameters"]

const paragraph = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
})
const tableRow = (cellType: "tableHeader" | "tableCell", cells: string[]) => ({
  type: "tableRow",
  content: cells.map((text) => ({
    type: cellType,
    content: [paragraph(text)],
  })),
})

const LONG_ACCORDION_CONTENT = {
  type: "prose",
  content: [
    paragraph(
      "Applicants must meet all of the following criteria before the application can be reviewed. Officers will contact you if any supporting documents are missing.",
    ),
    {
      type: "unorderedList",
      content: [
        "Be a Singapore Citizen or Permanent Resident aged 21 and above",
        "Have lived in Singapore for at least 2 of the past 3 years",
        "Not own any other residential property locally or overseas",
        "Have a gross monthly household income within the published ceiling",
      ].map((text) => ({ type: "listItem", content: [paragraph(text)] })),
    },
    paragraph(
      "Supporting documents should be uploaded in PDF format. Each file must be under 5MB.",
    ),
    {
      type: "table",
      content: [
        tableRow("tableHeader", [
          "Household size",
          "Income ceiling",
          "Processing time",
        ]),
        tableRow("tableCell", ["1 person", "$7,000", "4 weeks"]),
        tableRow("tableCell", ["2 persons", "$14,000", "4 weeks"]),
        tableRow("tableCell", ["3 persons", "$16,000", "6 weeks"]),
        tableRow("tableCell", ["4 or more", "$21,000", "6 weeks"]),
      ],
    },
    paragraph(
      "If your circumstances change while the application is being processed, update your details through the online form so the assessment reflects your latest situation.",
    ),
    paragraph(
      "Appeals must be submitted within 14 days of the outcome letter.",
    ),
  ],
}

const openAccordionBlock = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  await userEvent.click(
    await canvas.findByRole("button", { name: /This is an accordion block/i }),
  )
  await canvas.findByRole("button", { name: /Save changes/i })
  await waitFor(() => getEditorFromCanvas(canvasElement))
}

/** The nearest ancestor that scrolls: the drawer's form area. */
const getScrollParent = (element: HTMLElement): HTMLElement => {
  let node = element.parentElement
  while (node) {
    const { overflowY } = getComputedStyle(node)
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight
    ) {
      return node
    }
    node = node.parentElement
  }
  throw new Error("No scrolling ancestor found")
}

/** The nested editor's bordered box, which carries the 360px floor. */
const getEditorBox = (editor: Editor): HTMLElement => {
  let node = editor.view.dom.parentElement
  while (node) {
    if (getComputedStyle(node).minHeight === "360px") return node
    node = node.parentElement
  }
  throw new Error("Nested editor box not found")
}

/** An empty nested editor keeps a 360px floor, toolbar included. */
export const AccordionEmpty: Story = {
  parameters: SHORT_VIEWPORT,
  play: async ({ canvasElement }) => {
    await openAccordionBlock(canvasElement)
    const box = getEditorBox(getEditorFromCanvas(canvasElement))
    await expect(box.getBoundingClientRect().height).toBeGreaterThanOrEqual(360)
  },
}

/**
 * Long content grows the editor instead of scrolling inside it, and the
 * toolbar stays pinned to the top of the drawer as the form scrolls.
 */
export const AccordionLongContent: Story = {
  parameters: SHORT_VIEWPORT,
  play: async ({ canvasElement }) => {
    await openAccordionBlock(canvasElement)
    const editor = getEditorFromCanvas(canvasElement)
    editor.commands.setContent(LONG_ACCORDION_CONTENT)

    const toolbar = await within(canvasElement).findByRole("button", {
      name: /^bold$/i,
    })
    const toolbarBar = toolbar.parentElement
    if (!toolbarBar) throw new Error("Toolbar not found")

    // The scroller must be the drawer form, which holds the toolbar too, not
    // a box inside the editor.
    const scroller = getScrollParent(editor.view.dom)
    await expect(scroller.contains(toolbarBar)).toBe(true)

    // The editor shows all of its content: nothing inside it scrolls.
    const box = getEditorBox(editor)
    await expect(box.getBoundingClientRect().height).toBeGreaterThan(360)
    for (let node = editor.view.dom.parentElement; node && node !== box;) {
      await expect(node.scrollHeight).toBeLessThanOrEqual(node.clientHeight + 1)
      node = node.parentElement
    }

    scroller.scrollTop = 400
    await expect(scroller.scrollTop).toBe(400)

    // Pinned flush with the top of the drawer's visible area.
    await waitFor(() =>
      expect(
        Math.abs(
          toolbarBar.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top,
        ),
      ).toBeLessThan(2),
    )
  },
}

/**
 * The table pencil is portaled and fixed, so it has to follow the drawer's
 * scroll now that nested editors grow instead of scrolling themselves.
 */
export const AccordionTablePencilFollowsDrawerScroll: Story = {
  parameters: SHORT_VIEWPORT,
  play: async ({ canvasElement }) => {
    await openAccordionBlock(canvasElement)
    const editor = getEditorFromCanvas(canvasElement)
    // Extra text below the table, so the drawer can scroll the selected row
    // up under the pinned toolbar.
    editor.commands.setContent({
      ...LONG_ACCORDION_CONTENT,
      content: [
        ...LONG_ACCORDION_CONTENT.content,
        ...Array.from({ length: 8 }, (_, index) =>
          paragraph(`Further guidance, part ${index + 1}.`),
        ),
      ],
    })

    const scroller = getScrollParent(editor.view.dom)
    // Centre the row's last cell in the drawer so the pencil, which sits on
    // the selection's bottom-right corner, starts on screen.
    const corner = editor.view.nodeDOM(nthCellPos(editor, 5))
    if (!(corner instanceof HTMLElement)) throw new Error("Cell not found")
    scroller.scrollTop +=
      corner.getBoundingClientRect().bottom -
      scroller.getBoundingClientRect().top -
      scroller.clientHeight / 2

    // The menu only shows while the editor has focus, as after a real click.
    await userEvent.click(corner)
    editor
      .chain()
      .focus()
      .setCellSelection({
        anchorCell: nthCellPos(editor, 3),
        headCell: nthCellPos(editor, 5),
      })
      .run()

    const pencil = await withinPortals(canvasElement).findByRole("button", {
      name: "Table actions",
    })
    const before = pencil.getBoundingClientRect().top

    scroller.scrollTop -= 60
    await waitFor(() =>
      expect(pencil.getBoundingClientRect().top - before).toBeCloseTo(60, -1),
    )

    // Pinned toolbar covering the corner: the pencil hides rather than
    // painting over the toolbar, and comes back once the corner clears it.
    const toolbarBar = (
      await within(canvasElement).findByRole("button", { name: /^bold$/i })
    ).parentElement
    if (!toolbarBar) throw new Error("Toolbar not found")
    const scrollCornerBelowToolbarBy = (gap: number) => {
      scroller.scrollTop +=
        corner.getBoundingClientRect().bottom -
        toolbarBar.getBoundingClientRect().bottom -
        gap
    }
    const queryPencil = () =>
      withinPortals(canvasElement).queryByRole("button", {
        name: "Table actions",
      })
    scrollCornerBelowToolbarBy(-8)
    await waitFor(() => expect(queryPencil()).not.toBeInTheDocument())
    scrollCornerBelowToolbarBy(40)
    await waitFor(() => expect(queryPencil()).toBeInTheDocument())

    // Scrolled back to the top, the selected row is far below the drawer.
    scroller.scrollTop = 0
    await waitFor(() =>
      expect(
        withinPortals(canvasElement).queryByRole("button", {
          name: "Table actions",
        }),
      ).not.toBeInTheDocument(),
    )
  },
}

/**
 * Typing or arrowing up scrolls the caret into view, and the pinned toolbar
 * covers the top of the drawer, so the caret has to land below it.
 */
export const AccordionCaretClearsStickyToolbar: Story = {
  parameters: SHORT_VIEWPORT,
  play: async ({ canvasElement }) => {
    await openAccordionBlock(canvasElement)
    const editor = getEditorFromCanvas(canvasElement)
    editor.commands.setContent(LONG_ACCORDION_CONTENT)

    let pos = -1
    editor.state.doc.descendants((node, nodePos) => {
      if (pos === -1 && node.isText && node.text?.startsWith("Applicants")) {
        pos = nodePos + 3
      }
    })
    await userEvent.click(editor.view.dom)
    editor.commands.setTextSelection(pos)

    // Park that line just inside the top of the drawer, under the toolbar.
    const scroller = getScrollParent(editor.view.dom)
    scroller.scrollTop +=
      editor.view.coordsAtPos(pos).top -
      scroller.getBoundingClientRect().top -
      10

    await userEvent.keyboard("x")

    const toolbar = await within(canvasElement).findByRole("button", {
      name: /^bold$/i,
    })
    if (!toolbar.parentElement) throw new Error("Toolbar not found")
    const toolbarBottom = toolbar.parentElement.getBoundingClientRect().bottom
    await waitFor(() =>
      expect(
        editor.view.coordsAtPos(editor.state.selection.from).top,
      ).toBeGreaterThanOrEqual(toolbarBottom),
    )
  },
}

/**
 * The expanded table has no pinned toolbar, so the caret clearance turns off
 * there and comes back on return to the drawer.
 */
export const AccordionCaretClearanceOffInExpandedTable: Story = {
  parameters: SHORT_VIEWPORT,
  play: async ({ canvasElement }) => {
    await openAccordionBlock(canvasElement)
    const editor = getEditorFromCanvas(canvasElement)
    editor.commands.setContent(LONG_ACCORDION_CONTENT)
    const caretClearance = () => {
      const margin = editor.view.someProp("scrollMargin")
      return typeof margin === "number" ? margin : (margin?.top ?? 0)
    }
    await waitFor(() => expect(caretClearance()).toBeGreaterThan(0))

    await userEvent.click(
      await within(canvasElement).findByRole("button", {
        name: "Expand table",
      }),
    )
    const dialog = await withinPortals(canvasElement).findByRole("dialog", {
      name: "Expanded table",
    })
    await waitFor(() => expect(caretClearance()).toBe(0))

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Back to editing" }),
    )
    await waitFor(() => expect(caretClearance()).toBeGreaterThan(0))
  },
}

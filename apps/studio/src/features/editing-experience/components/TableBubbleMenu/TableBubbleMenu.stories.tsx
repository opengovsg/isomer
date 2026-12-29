import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { Editor, JSONContent } from "@tiptap/react"
import { Box } from "@chakra-ui/react"
import { useEffect, useState } from "react"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { TiptapProseEditor } from "~/features/editing-experience/components/form-builder/renderers/TipTapEditor"
import { useTextEditor } from "~/features/editing-experience/hooks/useTextEditor/useTextEditor"

const textCell = (
  text: string,
  attrs?: { rowspan: number },
  type: "tableCell" | "tableHeader" = "tableCell",
): JSONContent => ({
  type,
  ...(attrs ? { attrs } : {}),
  content: [
    { type: "paragraph", content: text ? [{ type: "text", text }] : [] },
  ],
})

// ISOM-2892: "1A" is merged down three rows and its third row is a stray,
// empty row. Reading order: header 0-3, "1A" row 4-7, next row 8-10, stray
// row 11-13.
const MERGED_CLASS_CONTENT: JSONContent = {
  type: "prose",
  content: [
    {
      type: "table",
      attrs: { caption: "Primary 1 teaching staff" },
      content: [
        {
          type: "tableRow",
          content: ["Class", "Subject", "Name", "Email"].map((text) =>
            textCell(text, undefined, "tableHeader"),
          ),
        },
        {
          type: "tableRow",
          content: [
            textCell("1A", { rowspan: 3 }),
            textCell("Form Teacher 1"),
            textCell("Teacher A"),
            textCell("Email"),
          ],
        },
        {
          type: "tableRow",
          content: [
            textCell("Form Teacher 2"),
            textCell("Teacher B"),
            textCell("Email"),
          ],
        },
        {
          type: "tableRow",
          content: [textCell(""), textCell(""), textCell("")],
        },
        {
          type: "tableRow",
          content: [
            textCell("1B"),
            textCell("Form Teacher 1"),
            textCell("Teacher C"),
            textCell("Email"),
          ],
        },
      ],
    },
  ],
}

const cellPositions = (editor: Editor): number[] => {
  const positions: number[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      positions.push(pos)
      return false
    }
    return true
  })
  return positions
}

// Selects the row under "Form Teacher 2" plus the stray row beside "1A".
const MergeStrayRowHarness = () => {
  const [content, setContent] = useState<JSONContent | undefined>(
    MERGED_CLASS_CONTENT,
  )
  const editor = useTextEditor({ data: content, handleChange: setContent })

  useEffect(() => {
    if (!editor) return
    const cells = cellPositions(editor)
    const anchorCell = cells[8]
    const headCell = cells[13]
    if (anchorCell === undefined || headCell === undefined) return
    editor.chain().focus().setCellSelection({ anchorCell, headCell }).run()
  }, [editor])

  return (
    <Box p="3rem" maxW="48rem" mx="auto">
      <TiptapProseEditor editor={editor} />
    </Box>
  )
}

const meta: Meta<typeof MergeStrayRowHarness> = {
  title: "Features/EditingExperience/TableBubbleMenu",
  component: MergeStrayRowHarness,
}

export default meta
type Story = StoryObj<typeof MergeStrayRowHarness>

// The officer selects a stray row and the row above it, beside a cell merged
// down several rows. Merge cells must be offered so the stray row can go.
export const MergeStrayRowBesideMergedCell: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText("1A")).toBeInTheDocument()

    // The menu renders in a portal, outside the story's canvas.
    const page = within(canvasElement.ownerDocument.body)
    const trigger = await page.findByRole("button", {
      name: "Table actions",
    })
    await userEvent.click(trigger)

    await waitFor(async () => {
      await expect(page.getByText("Merge cells")).toBeInTheDocument()
    })
  },
}

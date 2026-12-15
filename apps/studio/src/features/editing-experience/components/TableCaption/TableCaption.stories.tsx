import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { JSONContent } from "@tiptap/react"
import { Box } from "@chakra-ui/react"
import { useState } from "react"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { TiptapProseEditor } from "~/features/editing-experience/components/form-builder/renderers/TipTapEditor"
import { useTextEditor } from "~/features/editing-experience/hooks/useTextEditor"

import { revealEmptyTableCaptions } from "./captionValidation"
import { TABLE_CAPTION_ERROR, TABLE_CAPTION_PLACEHOLDER } from "./TableCaption"

const tableContent = (caption: string) => ({
  type: "table",
  attrs: { caption },
  content: [
    {
      type: "tableRow",
      content: ["Column A", "Column B"].map((text) => ({
        type: "tableHeader",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
    {
      type: "tableRow",
      content: ["Row 1, A", "Row 1, B"].map((text) => ({
        type: "tableCell",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
  ],
})

const EMPTY_CAPTION: JSONContent = {
  type: "prose",
  content: [
    tableContent(""),
    {
      type: "paragraph",
      content: [{ type: "text", text: "Text after the table" }],
    },
  ],
}

const SINGLE_TABLE_WITH_CAPTION: JSONContent = {
  type: "prose",
  content: [tableContent("Figure 1: Quarterly revenue by department")],
}

const LONG_CAPTION: JSONContent = {
  type: "prose",
  content: [
    tableContent(
      "Fees payable by each category of applicant for the 2026 intake, including application, enrolment and miscellaneous fees, before any subsidies, bursaries or grants are applied",
    ),
  ],
}

const HIDDEN_CAPTION: JSONContent = {
  type: "prose",
  content: [
    {
      ...tableContent("Fees for 2026 intake"),
      attrs: { caption: "Fees for 2026 intake", showCaption: false },
    },
  ],
}

const WIDE_TABLE: JSONContent = {
  type: "prose",
  content: [
    {
      type: "table",
      attrs: {
        caption: "Wide table",
        columnWidths: [400, 400, 400],
      },
      content: [
        {
          type: "tableRow",
          content: ["Alpha", "Beta", "Gamma"].map((text) => ({
            type: "tableHeader",
            content: [{ type: "paragraph", content: [{ type: "text", text }] }],
          })),
        },
        {
          type: "tableRow",
          content: ["One", "Two", "Three"].map((text) => ({
            type: "tableCell",
            content: [{ type: "paragraph", content: [{ type: "text", text }] }],
          })),
        },
      ],
    },
  ],
}

const TableCaptionHarness = ({
  initialContent,
  isEditable = true,
}: {
  initialContent: JSONContent
  isEditable?: boolean
}) => {
  const [content, setContent] = useState<JSONContent | undefined>(
    initialContent,
  )
  const editor = useTextEditor({ data: content, handleChange: setContent })
  // Node views read editability when they mount, so set it before they render.
  if (editor && editor.isEditable !== isEditable) {
    editor.setEditable(isEditable, false)
  }

  return (
    <Box p="3rem" maxW="48rem" mx="auto">
      <TiptapProseEditor editor={editor} />
    </Box>
  )
}

const meta: Meta<typeof TableCaptionHarness> = {
  title: "Features/EditingExperience/TableCaption",
  component: TableCaptionHarness,
}

export default meta
type Story = StoryObj<typeof TableCaptionHarness>

export const EmptyCaption: Story = {
  args: { initialContent: EMPTY_CAPTION },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const textarea = await canvas.findByRole("textbox", {
      name: "Table caption",
    })
    await expect(textarea).toHaveValue("")
    await expect(textarea).toHaveAttribute(
      "placeholder",
      TABLE_CAPTION_PLACEHOLDER,
    )
    await expect(
      canvas.getByRole("checkbox", { name: "Show caption" }),
    ).toBeChecked()
    await expect(
      canvas.queryByText(TABLE_CAPTION_ERROR),
    ).not.toBeInTheDocument()
  },
}

export const EmptyCaptionOnSave: Story = {
  args: { initialContent: EMPTY_CAPTION },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const textarea = await canvas.findByRole("textbox", {
      name: "Table caption",
    })

    await expect(revealEmptyTableCaptions()).toBe(true)

    await expect(await canvas.findByText(TABLE_CAPTION_ERROR)).toBeVisible()
    await expect(textarea).toHaveFocus()

    await userEvent.type(textarea, "Fees for 2026 intake")
    await waitFor(async () => {
      await expect(
        canvas.queryByText(TABLE_CAPTION_ERROR),
      ).not.toBeInTheDocument()
    })
  },
}

export const TypeCaption: Story = {
  args: { initialContent: EMPTY_CAPTION },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const textarea = await canvas.findByRole("textbox", {
      name: "Table caption",
    })

    await userEvent.type(textarea, "Fees for 2026 intake")

    await expect(textarea).toHaveValue("Fees for 2026 intake")
  },
}

export const PopulatedCaption: Story = {
  args: { initialContent: SINGLE_TABLE_WITH_CAPTION },
}

export const LongCaption: Story = {
  args: { initialContent: LONG_CAPTION },
}

export const ShowCaptionOff: Story = {
  args: { initialContent: HIDDEN_CAPTION },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByRole("textbox", { name: "Table caption" }),
    ).toHaveValue("Fees for 2026 intake")
    await expect(
      canvas.getByRole("checkbox", { name: "Show caption" }),
    ).not.toBeChecked()
  },
}

export const ReadOnly: Story = {
  args: { initialContent: SINGLE_TABLE_WITH_CAPTION, isEditable: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText("Figure 1: Quarterly revenue by department"),
    ).toBeInTheDocument()
    await expect(
      canvas.getByRole("checkbox", { name: "Show caption" }),
    ).toBeDisabled()
  },
}

export const OverflowingTable: Story = {
  args: { initialContent: WIDE_TABLE },
}

export const ExpandedTable: Story = {
  args: { initialContent: SINGLE_TABLE_WITH_CAPTION },
}

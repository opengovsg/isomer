import type { Level } from "@tiptap/extension-heading"
import type { Extensions } from "@tiptap/react"
import type { Editor } from "@tiptap/react"
import {
  getTableCellBackgroundColorCss,
  isTableCellBackgroundColorToken,
} from "@opengovsg/isomer-components"
import { Bold } from "@tiptap/extension-bold"
import { BulletList } from "@tiptap/extension-bullet-list"
import { Document } from "@tiptap/extension-document"
import { Dropcursor } from "@tiptap/extension-dropcursor"
import { Gapcursor } from "@tiptap/extension-gapcursor"
import { HardBreak } from "@tiptap/extension-hard-break"
import { Heading } from "@tiptap/extension-heading"
import { History } from "@tiptap/extension-history"
import { HorizontalRule } from "@tiptap/extension-horizontal-rule"
import { Italic } from "@tiptap/extension-italic"
import { Link } from "@tiptap/extension-link"
import { ListItem } from "@tiptap/extension-list-item"
import { OrderedList } from "@tiptap/extension-ordered-list"
import { Paragraph } from "@tiptap/extension-paragraph"
import { Strike } from "@tiptap/extension-strike"
import { Subscript } from "@tiptap/extension-subscript"
import { Superscript } from "@tiptap/extension-superscript"
import { Table } from "@tiptap/extension-table"
import { TableCell } from "@tiptap/extension-table-cell"
import { TableHeader } from "@tiptap/extension-table-header"
import { TableRow } from "@tiptap/extension-table-row"
import { Text } from "@tiptap/extension-text"
import { Underline } from "@tiptap/extension-underline"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { ReactNodeViewRenderer, textblockTypeInputRule } from "@tiptap/react"
import { TableNodeView } from "~/features/editing-experience/components/TableCaption/TableNodeView"
import { DEFAULT_TABLE_CAPTION } from "~/features/editing-experience/components/TableCaption/utils"
import {
  insertColumnWidth,
  removeColumnWidths,
  withStoredColumnWidths,
  type WidthCommand,
} from "~/features/editing-experience/utils/columnWidths"

import { canMergeCells } from "../../components/TableBubbleMenu/TableBubbleMenu.utils"
import {
  focusTableBubbleMenuTrigger,
  runTableBubbleMenuFocusTrigger,
} from "../../components/TableBubbleMenu/tableBubbleMenuFocus"
import {
  createTableSelectionBorderPlugin,
  getHtmlWithRelativeReferenceLinks,
} from "../../utils"
import { expandedTablePlugin } from "../../utils/expandTableEditor"
import {
  wrapHeaderToggleCommand,
  type HeaderToggleCommand,
} from "./clearTableCellBackgroundOnKindChange"
import { createContinueNumberingPlugin } from "./continueNumbering"
import { deleteEmptyTextblockBeforeTable } from "./deleteEmptyTextblockBeforeTable"
import {
  enterInUnnumberedParagraph,
  joinUnnumberedParagraphBackward,
  splitItemAtUnnumberedParagraph,
} from "./listItemParagraphs"
import { KeepTabInEditor, ParagraphIndent } from "./paragraphIndent"
import { PasteLists } from "./pasteLists"
import { selectTableCellContent } from "./selectTableCellContent"

export const HEADING_TYPE = "heading"
export const PARAGRAPH_TYPE = "paragraph"

const HEADING_LEVELS: Level[] = [2, 3, 4, 5]

export const BASE_EXTENSIONS: Extensions = [
  Link.extend({
    addProseMirrorPlugins() {
      return [
        // NOTE: This plugin is used to transform links inside the HTML content
        // copied by the user from the preview, as browsers will automatically
        // transform relative links (in the form of [resource:siteId:resourceId])
        // into absolute links:
        // https://studio.isomer.gov.sg/sites/1/pages/[resource:siteId:resourceId]
        // This plugin will transform the absolute links back into the relative
        // links, so that the original link is preserved in the editor.
        new Plugin({
          key: new PluginKey("transformReferenceLinks"),
          props: {
            transformPastedHTML(html, _) {
              return getHtmlWithRelativeReferenceLinks(html)
            },
          },
        }),
        ...(this.parent?.() ?? []),
      ]
    },
  }).configure({
    HTMLAttributes: {
      rel: "",
      target: "_self",
    },
    openOnClick: false,
  }),
  Bold,
  Document.extend({
    name: "prose",
  }),
  Dropcursor,
  Gapcursor,
  HardBreak,
  History,
  Italic,
  Paragraph,
  Text,
  Underline,
]

export const PROSE_EXTENSIONS: Extensions = [
  BulletList.extend({
    name: "unorderedList",
    addCommands() {
      const parent = this.parent?.()
      return {
        ...parent,
        toggleBulletList: () => (props) =>
          splitItemAtUnnumberedParagraph("unorderedList")(props) ||
          (parent?.toggleBulletList?.()(props) ?? false),
      }
    },
  }).configure({
    HTMLAttributes: {
      class: "list-disc",
    },
  }),
  HorizontalRule.extend({
    name: "divider",
  }),
  ListItem.extend({
    // 2nd+ paragraphs are unnumbered paragraphs of the item, as in Word.
    content: "paragraph (paragraph | list)*",
    addKeyboardShortcuts() {
      const parent = this.parent?.()
      return {
        ...parent,
        Enter: (props) =>
          this.editor.commands.command(enterInUnnumberedParagraph) ||
          (parent?.Enter?.(props) ?? false),
        Backspace: () =>
          this.editor.commands.command(joinUnnumberedParagraphBackward),
      }
    },
  }).configure({
    bulletListTypeName: "unorderedList",
    orderedListTypeName: "orderedList",
  }),
  OrderedList.extend({
    name: "orderedList",
    addCommands() {
      const parent = this.parent?.()
      return {
        ...parent,
        toggleOrderedList: () => (props) =>
          splitItemAtUnnumberedParagraph("orderedList")(props) ||
          (parent?.toggleOrderedList?.()(props) ?? false),
      }
    },
    addAttributes() {
      return {
        ...this.parent?.(),
        // "Continue from previous list": the plugin below keeps `start` in sync.
        continuePrevious: {
          default: null,
          // Not carried through copy and paste: a pasted list keeps its start
          // number but not the link, as lists in other blocks never link.
          parseHTML: () => null,
          renderHTML: () => ({}),
        },
      }
    },
    // Leaves out Tiptap's plain-text numbered-list paste on purpose: it would
    // replace PasteLists' nesting and convert lines PasteLists leaves as text.
    addProseMirrorPlugins: () => [createContinueNumberingPlugin()],
  }).configure({
    HTMLAttributes: {
      class: "list-decimal",
    },
  }),
  PasteLists,
  Strike,
  Superscript,
  Subscript,
  ParagraphIndent,
  KeepTabInEditor,
]

export const IsomerTable = Table.extend({
  // Higher than TipTap's default keymap so Mod-a is handled here first.
  priority: 101,
  addCommands() {
    const parent = this.parent?.()
    const parentToggleHeaderRow = parent?.toggleHeaderRow
    const parentToggleHeaderColumn = parent?.toggleHeaderColumn
    const parentMergeCells = parent?.mergeCells

    return {
      ...parent,
      mergeCells: () => (props) => {
        if (!canMergeCells(props.state)) return false
        return parentMergeCells?.()(props) ?? false
      },
      focusTableBubbleMenuTrigger:
        () =>
        ({ editor }: { editor: Editor }) =>
          runTableBubbleMenuFocusTrigger(editor),
      toggleHeaderRow: wrapHeaderToggleCommand(
        parentToggleHeaderRow?.() as HeaderToggleCommand | undefined,
      ),
      toggleHeaderColumn: wrapHeaderToggleCommand(
        parentToggleHeaderColumn?.() as HeaderToggleCommand | undefined,
      ),
      addColumnBefore: () =>
        withStoredColumnWidths(
          parent?.addColumnBefore?.() as WidthCommand | undefined,
          (widths, rect) => insertColumnWidth(widths, rect.left),
        ),
      addColumnAfter: () =>
        withStoredColumnWidths(
          parent?.addColumnAfter?.() as WidthCommand | undefined,
          (widths, rect) => insertColumnWidth(widths, rect.right),
        ),
      deleteColumn: () =>
        withStoredColumnWidths(
          parent?.deleteColumn?.() as WidthCommand | undefined,
          (widths, rect) => removeColumnWidths(widths, rect.left, rect.right),
        ),
    }
  },
  addAttributes() {
    return {
      caption: {
        default: DEFAULT_TABLE_CAPTION,
      },
      columnWidths: {
        default: null,
        // Clipboard HTML stringifies attrs unpredictably; ignore widths on paste.
        parseHTML: () => null,
      },
    }
  },
  // Custom node view renders the caption above the table.
  addNodeView() {
    return ReactNodeViewRenderer(TableNodeView, {
      contentDOMElementTag: "tbody",
    })
  },
  addKeyboardShortcuts() {
    const parentShortcuts = this.parent?.() ?? {}
    const deleteTableWhenAllCellsSelected = parentShortcuts.Backspace

    const handleBackspace = () =>
      deleteEmptyTextblockBeforeTable(this.editor) ||
      deleteTableWhenAllCellsSelected?.({ editor: this.editor }) ||
      false

    return {
      ...parentShortcuts,
      "Mod-a": () =>
        selectTableCellContent(this.editor) || this.editor.commands.selectAll(),
      Tab: ({ editor }) => {
        if (focusTableBubbleMenuTrigger(editor)) {
          return true
        }
        return parentShortcuts.Tab?.({ editor }) ?? false
      },
      Backspace: handleBackspace,
      "Mod-Backspace": handleBackspace,
      "Shift-Backspace": handleBackspace,
    }
  },
  addProseMirrorPlugins() {
    return [
      ...(this.parent?.() ?? []),
      createTableSelectionBorderPlugin(),
      expandedTablePlugin(),
    ]
  },
})

const tableCellBackgroundColorAttribute = {
  default: null as string | null,
  parseHTML: (element: HTMLElement) => {
    const value = element.getAttribute("data-background-color")
    return isTableCellBackgroundColorToken(value) ? value : null
  },
  renderHTML: (attributes: Record<string, unknown>) => {
    const css = getTableCellBackgroundColorCss(attributes.backgroundColor)
    if (!css || !isTableCellBackgroundColorToken(attributes.backgroundColor)) {
      return {}
    }

    return {
      "data-background-color": attributes.backgroundColor,
      style: `background-color: ${css}`,
    }
  },
}

export const IsomerTableCell = TableCell.extend({
  content: "(paragraph|list)+",
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: tableCellBackgroundColorAttribute,
    }
  },
})

export const IsomerTableHeader = TableHeader.extend({
  content: "paragraph+",
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: tableCellBackgroundColorAttribute,
    }
  },
})

export const IsomerHeading = Heading.extend({
  content: "text*",
  marks: "",
  // NOTE: Have to override the default input rules
  // because we should map the number of `#` into
  // a h<num # + 1>.
  // eg: # -> h2
  //     ## -> h3
  addInputRules() {
    return HEADING_LEVELS.map((level) => {
      return textblockTypeInputRule({
        find: new RegExp(`^(#{1,${level - 1}})\\s$`),
        type: this.type,
        getAttributes: {
          level,
        },
      })
    })
  },
}).configure({
  levels: HEADING_LEVELS,
})

export const TEXT_EDITOR_EXTRA_EXTENSIONS: Extensions = [
  ...PROSE_EXTENSIONS,
  TableRow,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
  IsomerHeading,
]

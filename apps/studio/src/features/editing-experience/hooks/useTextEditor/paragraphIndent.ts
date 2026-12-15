import type { CommandProps } from "@tiptap/react"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Extension } from "@tiptap/react"

const PARAGRAPH = "paragraph"
export const LEAVE_EDITOR_HINT = "Press Escape, then Tab, to leave the editor."
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta"])

/** Sets the indent of top-level paragraphs in the selection; false if none. */
export const setTopLevelIndent =
  (indent: 1 | null) =>
  ({ tr, state, dispatch }: CommandProps): boolean => {
    const { from, to } = tr.selection
    // tr.doc changes with each edit, so compare against the starting doc.
    const doc = tr.doc
    let found = false
    doc.nodesBetween(from, to, (node, pos, parent) => {
      if (parent !== doc) return false
      if (node.type.name !== PARAGRAPH) return false
      found = true
      if (dispatch && node.attrs.indent !== indent) {
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent })
      }
      return false
    })
    // Keep bold/italic toggled at the caret for the next typed text.
    if (dispatch && state.storedMarks) tr.setStoredMarks(state.storedMarks)
    return found
  }

/** Backspace at the start of an indented paragraph removes the indent. */
export const outdentAtParagraphStart = (props: CommandProps): boolean => {
  const { $from, empty } = props.tr.selection
  if (!empty || $from.parentOffset > 0 || $from.depth !== 1) return false
  if ($from.parent.type.name !== PARAGRAPH || !$from.parent.attrs.indent) {
    return false
  }
  return setTopLevelIndent(null)(props)
}

/** Tab indents a plain paragraph, Shift+Tab and Backspace remove it, and Esc then Tab leaves the editor. */
export const ParagraphIndent = Extension.create({
  name: "paragraphIndent",
  // Above IsomerTable (101), so Backspace outdents an empty indented paragraph
  // before the table guard deletes it. Tab only acts on top-level paragraphs.
  priority: 102,

  addGlobalAttributes() {
    return [
      {
        types: [PARAGRAPH],
        attributes: {
          indent: {
            default: null,
            parseHTML: (element) =>
              element.getAttribute("data-indent") === "1" ? 1 : null,
            renderHTML: (attributes) =>
              attributes.indent ? { "data-indent": "1" } : {},
          },
        },
      },
    ]
  },

  addKeyboardShortcuts() {
    const run = (command: (props: CommandProps) => boolean) => () =>
      this.editor.commands.command(command)
    return {
      Tab: run(setTopLevelIndent(1)),
      "Shift-Tab": run(setTopLevelIndent(null)),
      Backspace: run(outdentAtParagraphStart),
    }
  },

  addProseMirrorPlugins() {
    let leaveArmed = false
    return [
      new Plugin({
        key: new PluginKey("leaveEditorWithEscTab"),
        props: {
          attributes: { "aria-description": LEAVE_EDITOR_HINT },
          handleDOMEvents: {
            // Esc arms a one-shot escape hatch. Returning true from the next
            // Tab makes ProseMirror skip it, so the browser moves focus out.
            keydown: (_view, event) => {
              if (event.key === "Escape") {
                // An Esc that cancels text composition (IME) is not a request to leave.
                leaveArmed = !event.isComposing
                return false
              }
              // Pressing Shift for Shift+Tab sends its own keydown first.
              if (MODIFIER_KEYS.has(event.key)) return false
              const leave = leaveArmed && event.key === "Tab"
              leaveArmed = false
              return leave
            },
            blur: () => {
              leaveArmed = false
              return false
            },
            mousedown: () => {
              leaveArmed = false
              return false
            },
          },
        },
      }),
      // Only top-level paragraphs can be indented: clear it when a paragraph
      // ends up in a list, table cell or other container.
      new Plugin({
        key: new PluginKey("clearNestedIndent"),
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some((tr) => tr.docChanged)) return null
          const { tr } = newState
          newState.doc.descendants((node, pos, parent) => {
            if (node.attrs.indent && parent !== newState.doc) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: null })
            }
            return !node.isTextblock
          })
          return tr.docChanged ? tr : null
        },
      }),
    ]
  },
})

// Runs after the list and table keymaps, so Tab that nothing used (e.g. on the
// first list item or a heading) stays in the editor. Esc then Tab still leaves.
export const KeepTabInEditor = Extension.create({
  name: "keepTabInEditor",
  priority: 1,
  addKeyboardShortcuts() {
    return { Tab: () => true, "Shift-Tab": () => true }
  },
})

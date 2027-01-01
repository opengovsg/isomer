import { Editor } from "@tiptap/react"
import { afterEach, describe, expect, it } from "vitest"

import { BASE_EXTENSIONS, PROSE_EXTENSIONS } from "../constants"

const createEditor = () => {
  const element = document.createElement("div")
  document.body.append(element)
  return new Editor({
    element,
    extensions: [...BASE_EXTENSIONS, ...PROSE_EXTENSIONS],
    content: { type: "prose", content: [{ type: "paragraph" }] },
  })
}

const paste = (editor: Editor, html: string) => {
  const clipboardData = new DataTransfer()
  clipboardData.setData("text/html", html)
  editor.view.dom.dispatchEvent(
    new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    }),
  )
}

const linkAttrs = (editor: Editor) => {
  const marks: Record<string, unknown>[] = []
  editor.state.doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name === "link") marks.push(mark.attrs)
    }
  })
  return marks
}

describe("pasting links", () => {
  let editor: Editor

  afterEach(() => {
    editor.destroy()
    document.body.replaceChildren()
  })

  it("drops the preview's new-tab target, rel and classes from a pasted external link", () => {
    // Arrange
    editor = createEditor()
    editor.commands.focus()

    // Act
    paste(
      editor,
      '<p>See <a target="_blank" rel="noopener nofollow" class="outline-none outline-0" href="https://www.example.com/x">example site</a> now.</p>',
    )

    // Assert
    expect(linkAttrs(editor)).toEqual([
      expect.objectContaining({
        href: "https://www.example.com/x",
        target: "_self",
        rel: "",
        class: null,
      }),
    ])
    expect(editor.getText()).toContain("See example site now.")
  })

  it("keeps the href of a link pasted from Word", () => {
    // Arrange
    editor = createEditor()
    editor.commands.focus()

    // Act
    paste(
      editor,
      "<p class=MsoNormal>Read the <a href=\"https://www.example.com/report\"><span style='color:#0563C1'>example site</span></a>.<o:p></o:p></p>",
    )

    // Assert
    expect(linkAttrs(editor)).toEqual([
      expect.objectContaining({
        href: "https://www.example.com/report",
        target: "_self",
      }),
    ])
  })
})

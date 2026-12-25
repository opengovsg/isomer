import type { IsomerSchema } from "@opengovsg/isomer-components"
import { describe, expect, it } from "vitest"

import {
  decideDiscardSwitch,
  decidePreviewEdit,
  isPreviewBlockEditable,
} from "../previewBlockSwitch"

const prose = (text: string) =>
  ({
    type: "prose",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text }],
      },
    ],
  }) as IsomerSchema["content"][number]

const page = (
  content: IsomerSchema["content"],
  title = "Test page",
): IsomerSchema => ({
  version: "0.1.0",
  layout: "content",
  page: { title },
  content,
})

describe("isPreviewBlockEditable", () => {
  it("is false when the preview index is not a stored content block", () => {
    // Arrange
    const content = [prose("Only block")]

    // Act / Assert
    expect(isPreviewBlockEditable(content, null)).toBe(false)
    expect(isPreviewBlockEditable(content, 1)).toBe(false)
    expect(isPreviewBlockEditable(content, 0)).toBe(true)
  })
})

describe("decidePreviewEdit", () => {
  const saved = page([prose("First"), prose("Second")])

  it("asks to discard when the page header is dirty and the same block is opened again", () => {
    // Arrange
    const preview = page([prose("First"), prose("Second")], "Edited title")

    // Act
    const action = decidePreviewEdit({
      hoveredBlockIndex: 0,
      previewPageState: preview,
      savedPageState: saved,
      currActiveIdx: 0,
      drawerState: { state: "metadataEditor" },
      addedBlockIndex: null,
    })

    // Assert
    expect(action).toEqual({
      type: "confirm",
      block: prose("First"),
      index: 0,
    })
  })

  it("stays in the block editor when that block is already open", () => {
    // Arrange
    const preview = page([prose("First edited"), prose("Second")])

    // Act
    const action = decidePreviewEdit({
      hoveredBlockIndex: 0,
      previewPageState: preview,
      savedPageState: saved,
      currActiveIdx: 0,
      drawerState: { state: "nativeEditor" },
      addedBlockIndex: null,
    })

    // Assert
    expect(action).toMatchObject({
      type: "open",
      index: 0,
      clearAddedBlock: false,
      pageState: preview,
    })
  })

  it("drops an unconfirmed new block when opening a different block", () => {
    // Arrange
    const withNewBlock = page([prose("First"), prose("New"), prose("Second")])

    // Act
    const action = decidePreviewEdit({
      hoveredBlockIndex: 2,
      previewPageState: withNewBlock,
      savedPageState: withNewBlock,
      currActiveIdx: 1,
      drawerState: { state: "nativeEditor" },
      addedBlockIndex: 1,
    })

    // Assert
    expect(action).toMatchObject({
      type: "open",
      index: 1,
      clearAddedBlock: true,
      block: prose("Second"),
    })
    if (action.type !== "open") return
    expect(action.pageState.content).toEqual([prose("First"), prose("Second")])
  })

  it("ignores a hover index that is not in the stored content", () => {
    // Arrange / Act
    const action = decidePreviewEdit({
      hoveredBlockIndex: 3,
      previewPageState: saved,
      savedPageState: saved,
      currActiveIdx: -1,
      drawerState: { state: "root" },
      addedBlockIndex: null,
    })

    // Assert
    expect(action).toEqual({ type: "ignore" })
  })
})

describe("decideDiscardSwitch", () => {
  it("removes an unconfirmed block and opens the block that was clicked", () => {
    // Arrange
    const saved = page([prose("First"), prose("New"), prose("Second")])

    // Act
    const result = decideDiscardSwitch({
      pendingBlock: prose("Second"),
      pendingIndex: 2,
      savedPageState: saved,
      addedBlockIndex: 1,
    })

    // Assert
    expect(result.clearAddedBlock).toBe(true)
    expect(result.pageState.content).toEqual([prose("First"), prose("Second")])
    expect(result.selection).toEqual({
      index: 1,
      block: prose("Second"),
    })
  })

  it("still removes a newly inserted child-pages block", () => {
    // Arrange
    const inserted = {
      type: "childrenpages",
      variant: "rows",
      showSummary: true,
      showThumbnail: false,
      childrenPagesOrdering: [],
    } as IsomerSchema["content"][number]
    const saved = page([prose("First"), inserted])

    // Act
    const result = decideDiscardSwitch({
      pendingBlock: prose("First"),
      pendingIndex: 0,
      savedPageState: saved,
      addedBlockIndex: 1,
    })

    // Assert
    expect(result.clearAddedBlock).toBe(true)
    expect(result.pageState.content).toEqual([prose("First")])
    expect(result.selection).toEqual({
      index: 0,
      block: prose("First"),
    })
  })

  it("keeps the new block when discard is confirmed in order to edit that block", () => {
    // Arrange
    const saved = page([prose("First"), prose("New")])

    // Act
    const result = decideDiscardSwitch({
      pendingBlock: prose("New"),
      pendingIndex: 1,
      savedPageState: saved,
      addedBlockIndex: 1,
    })

    // Assert
    expect(result.clearAddedBlock).toBe(false)
    expect(result.pageState.content).toEqual(saved.content)
    expect(result.selection?.index).toBe(1)
  })

  it("returns no selection when the clicked block exists only in the unsaved preview", () => {
    // Arrange
    const saved = page([prose("First")])

    // Act
    const result = decideDiscardSwitch({
      pendingBlock: prose("Only in preview"),
      pendingIndex: 1,
      savedPageState: saved,
      addedBlockIndex: null,
    })

    // Assert
    expect(result.pageState).toBe(saved)
    expect(result.selection).toBeNull()
  })
})
